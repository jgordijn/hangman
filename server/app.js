import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const publicDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');

export function createApp() {
  const app = express();
  app.use(express.json());

  app.get('/health', (req, res) => {
    res.json({ status: 'ok' });
  });

  app.use(express.static(publicDir));

  // Direct room links load the same single-page client shell.
  app.get('/room/:roomId', (req, res) => {
    res.sendFile('index.html', { root: publicDir });
  });

  return app;
}
