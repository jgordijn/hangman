import { createServer } from 'node:http';
import express from 'express';
import { WebSocketServer, type WebSocket } from 'ws';
import type { ClientMessage, ServerMessage } from '@hangman/shared';
import { loadConfig, resolveBaseUrl } from './config.js';
import { type Client, GameHub } from './hub.js';
import { parseClientMessage } from './protocol.js';

const config = loadConfig();
const hub = new GameHub();

const app = express();

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

// Serve the built browser client and fall back to it for client-side routes
// such as /room/:id so shareable links resolve to the single-page app.
app.use(express.static(config.clientDir));
app.get('*', (_req, res) => {
  res.sendFile('index.html', { root: config.clientDir });
});

const httpServer = createServer(app);
const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

wss.on('connection', (socket: WebSocket, request) => {
  const client = wrapSocket(socket);
  const baseUrl = resolveBaseUrl(
    config,
    request.headers['x-forwarded-proto'] as string | undefined,
    request.headers.host,
  );
  hub.connect(client, baseUrl);

  socket.on('message', (data) => {
    const message = parseClientMessage(data.toString());
    if (!message) {
      client.send({ type: 'error', code: 'bad_request', message: 'Malformed request.' });
      return;
    }
    hub.handle(client, message);
  });

  socket.on('close', () => hub.disconnect(client));
  socket.on('error', () => hub.disconnect(client));
});

function wrapSocket(socket: WebSocket): Client {
  return {
    send(message: ServerMessage): void {
      if (socket.readyState === socket.OPEN) {
        socket.send(JSON.stringify(message));
      }
    },
  };
}

httpServer.listen(config.port, config.host, () => {
  const advertised = config.baseUrl ?? `http://${config.host}:${config.port}`;
  console.log(`Gallows Gulch is live on ${advertised}`);
});

export type { ClientMessage };
