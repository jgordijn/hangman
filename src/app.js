import { createServer } from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { Server } from 'socket.io';
import { resolveBaseUrl } from './config.js';
import { RoomStore } from './game/roomStore.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const publicDir = path.join(__dirname, '..', 'public');
const indexHtml = fs.readFileSync(path.join(publicDir, 'index.html'), 'utf8');

function withStatusCode(error, fallback = 500) {
  return error?.statusCode || fallback;
}

export function createApp(config, options = {}) {
  const store = new RoomStore({
    roomTtlMs: config.roomTtlMs,
    pickWord: options.pickWord,
  });

  const app = express();
  const server = createServer(app);
  const io = new Server(server);

  const getBaseUrl = (req) => resolveBaseUrl(config, req);
  const getSocketBaseUrl = () => config.baseUrl || '';

  function broadcastLobby() {
    io.to('lobby').emit('lobby:update', {
      rooms: store.getLobbyRooms(getSocketBaseUrl()),
    });
  }

  function broadcastRoom(roomId) {
    const room = store.getRoom(roomId);
    if (!room) {
      io.to(`room:${roomId}`).emit('room:closed');
      return;
    }

    io.to(`room:${roomId}`).emit('room:update', {
      room: store.toClientRoom(room, getSocketBaseUrl()),
    });
  }

  app.use(express.json());
  app.use(express.static(publicDir));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/rooms', (req, res) => {
    res.json({
      rooms: store.getLobbyRooms(getBaseUrl(req)),
    });
  });

  app.get('/api/rooms/:roomId', (req, res) => {
    const { roomId } = req.params;
    const { playerId, token } = req.query;
    const access = store.getRoomAccess(roomId, {
      playerId,
      token,
      baseUrl: getBaseUrl(req),
    });

    if (!access.found) {
      res.status(404).json(access);
      return;
    }

    res.json(access);
  });

  app.post('/api/rooms', (req, res) => {
    try {
      const { name, visibility, language } = req.body || {};
      const { room, player } = store.createRoom({
        hostName: name,
        visibility,
        language,
      });

      broadcastLobby();
      res.status(201).json({
        room: store.toClientRoom(room, getBaseUrl(req)),
        player: store.toClientPlayer(player),
      });
    } catch (error) {
      res.status(withStatusCode(error)).json({ error: error.message });
    }
  });

  app.post('/api/rooms/random/join', (req, res) => {
    try {
      const { name } = req.body || {};
      const { room, player } = store.joinRandomRoom({ playerName: name });
      broadcastLobby();
      res.json({
        room: store.toClientRoom(room, getBaseUrl(req)),
        player: store.toClientPlayer(player),
      });
    } catch (error) {
      res.status(withStatusCode(error, 409)).json({ error: error.message });
    }
  });

  app.post('/api/rooms/:roomId/join', (req, res) => {
    try {
      const { roomId } = req.params;
      const { name } = req.body || {};
      const { room, player } = store.joinRoom(roomId, { playerName: name });
      broadcastLobby();
      res.json({
        room: store.toClientRoom(room, getBaseUrl(req)),
        player: store.toClientPlayer(player),
      });
      broadcastRoom(roomId);
    } catch (error) {
      res.status(withStatusCode(error, 409)).json({ error: error.message });
    }
  });

  app.get('/room/:roomId', (_req, res) => {
    res.type('html').send(indexHtml);
  });

  io.use((socket, next) => {
    const auth = socket.handshake.auth || {};

    if (auth.mode === 'lobby') {
      socket.data.mode = 'lobby';
      return next();
    }

    try {
      const { roomId, playerId, token } = auth;
      const { player } = store.attachPlayerSocket(roomId, playerId, token, socket.id);
      socket.data.mode = 'room';
      socket.data.roomId = roomId;
      socket.data.playerId = player.id;
      return next();
    } catch (error) {
      return next(error);
    }
  });

  io.on('connection', (socket) => {
    if (socket.data.mode === 'lobby') {
      socket.join('lobby');
      socket.emit('lobby:update', { rooms: store.getLobbyRooms(getSocketBaseUrl()) });
      return;
    }

    const { roomId, playerId } = socket.data;
    socket.join(`room:${roomId}`);
    broadcastRoom(roomId);
    broadcastLobby();

    socket.on('guess', ({ letter }, callback = () => {}) => {
      try {
        const { duplicate } = store.submitGuess(roomId, playerId, letter);
        broadcastRoom(roomId);
        broadcastLobby();
        callback({ ok: true, duplicate });
      } catch (error) {
        callback({ ok: false, error: error.message });
      }
    });

    socket.on('rematch', (_payload, callback = () => {}) => {
      try {
        store.requestRematch(roomId, playerId);
        broadcastRoom(roomId);
        broadcastLobby();
        callback({ ok: true });
      } catch (error) {
        callback({ ok: false, error: error.message });
      }
    });

    socket.on('disconnect', () => {
      store.detachPlayerSocket(roomId, playerId, socket.id);
      store.cleanupInactiveRooms();
      broadcastRoom(roomId);
      broadcastLobby();
    });
  });

  const cleanupInterval = setInterval(() => {
    store.cleanupInactiveRooms();
    broadcastLobby();
  }, Math.min(config.roomTtlMs, 60_000));
  cleanupInterval.unref();

  return {
    app,
    server,
    io,
    store,
    close: async () => {
      clearInterval(cleanupInterval);
      await new Promise((resolve) => io.close(resolve));
      if (server.listening) {
        await new Promise((resolve, reject) => {
          server.close((error) => (error ? reject(error) : resolve()));
        });
      }
    },
  };
}
