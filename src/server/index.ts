import express from 'express';
import { createServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';
import path from 'path';
import { registerGameHandlers } from './gameHandlers';
import { config } from './config';

const app = express();
const httpServer = createServer(app);

const io = new SocketIOServer(httpServer, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
});

// Serve static client files in production
const clientDistPath = path.join(__dirname, '..', 'client');
app.use(express.static(clientDistPath));
app.get('*', (_req, res) => {
  res.sendFile(path.join(clientDistPath, 'index.html'));
});

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

// Register socket handlers
io.on('connection', (socket) => {
  console.log(`Player connected: ${socket.id}`);
  registerGameHandlers(io, socket);
});

const { host, port } = config;
httpServer.listen(port, () => {
  console.log(`🤠 Hangman Saloon open at http://${host}:${port}`);
});

export { app, io, httpServer };
