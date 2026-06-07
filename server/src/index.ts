import { createServer } from 'node:http';
import express from 'express';
import { loadConfig } from './config.js';
import { GameHub } from './hub.js';
import { attachRealtime } from './realtime.js';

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
attachRealtime(httpServer, hub, config);

httpServer.listen(config.port, config.host, () => {
  const advertised = config.baseUrl ?? `http://${config.host}:${config.port}`;
  console.log(`Gallows Gulch is live on ${advertised}`);
});
