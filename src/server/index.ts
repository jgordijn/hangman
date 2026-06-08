import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, type WebSocket } from 'ws';
import { loadConfig } from './config.js';
import { GameServer, type ClientConnection } from './gameServer.js';

const config = loadConfig();
const game = new GameServer({ baseUrl: config.baseUrl });

// Built client assets live next to the bundled server output (dist/server ->
// dist/client). Serving the SPA from here keeps the whole game one deployable.
const here = fileURLToPath(new URL('.', import.meta.url));
const clientDir = join(here, '..', 'client');

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

async function serveStatic(urlPath: string): Promise<{ body: Buffer; type: string } | null> {
  const safe = normalize(urlPath).replace(/^(\.\.[/\\])+/, '');
  const candidate = join(clientDir, safe);
  if (candidate.startsWith(clientDir) && extname(candidate) && existsSync(candidate)) {
    return {
      body: await readFile(candidate),
      type: MIME[extname(candidate)] ?? 'application/octet-stream',
    };
  }
  return null;
}

const httpServer = createServer(async (req, res) => {
  const urlPath = (req.url ?? '/').split('?')[0];
  const asset = await serveStatic(urlPath === '/' ? '/index.html' : urlPath);
  if (asset) {
    res.writeHead(200, { 'content-type': asset.type });
    res.end(asset.body);
    return;
  }
  // SPA fallback: every other route (including /room/:id) loads the app shell.
  const indexPath = join(clientDir, 'index.html');
  if (existsSync(indexPath)) {
    res.writeHead(200, { 'content-type': MIME['.html'] });
    res.end(await readFile(indexPath));
    return;
  }
  res.writeHead(404, { 'content-type': 'text/plain' });
  res.end('Run "npm run build" to generate the client.');
});

const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

wss.on('connection', (socket: WebSocket) => {
  const connection: ClientConnection = {
    id: randomUUID(),
    send: (message) => socket.send(JSON.stringify(message)),
  };
  game.connect(connection);
  socket.on('message', (data) => game.handleRaw(connection.id, data.toString()));
  socket.on('close', () => game.disconnect(connection.id));
});

httpServer.listen(config.port, config.host, () => {
  // eslint-disable-next-line no-console
  console.log(`Gallows Gulch running at ${config.baseUrl} (bound to ${config.host}:${config.port})`);
});
