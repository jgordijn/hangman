import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { roomUrl } from '../shared/models.js';
import { RoomManager, RoomError } from './rooms.js';
import { GameError } from './game.js';
import { createWordPicker } from './words.js';
import { serializeRoom } from './serialize.js';

const rootDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const publicDir = path.join(rootDir, 'public');
const sharedDir = path.join(rootDir, 'shared');

export const ERROR_STATUS = {
  INVALID_VISIBILITY: 400,
  INVALID_LANGUAGE: 400,
  INVALID_LETTER: 400,
  ROOM_NOT_FOUND: 404,
  ROOM_FULL: 409,
  NO_PUBLIC_ROOMS: 409,
  ROUND_NOT_ACTIVE: 409,
  ROUND_NOT_FINISHED: 409,
  ROUND_OVER: 409,
  NOT_IN_ROOM: 409,
  NOT_YOUR_TURN: 409,
  DUPLICATE_GUESS: 409,
};

function respond(res, status, build) {
  try {
    res.status(status).json(build());
  } catch (err) {
    if (err instanceof RoomError || err instanceof GameError) {
      res.status(ERROR_STATUS[err.code]).json({ code: err.code, message: err.message });
      return;
    }
    throw err;
  }
}

export function createApp({
  rooms = new RoomManager({ pickWord: createWordPicker() }),
  baseUrl = '',
} = {}) {
  const app = express();
  app.use(express.json());

  const membership = (room, player) => ({
    room: serializeRoom(room),
    playerId: player.id,
    roomUrl: roomUrl(baseUrl, room.id),
  });

  app.get('/health', (req, res) => {
    res.json({ status: 'ok' });
  });

  app.get('/api/rooms', (req, res) => {
    res.json({ rooms: rooms.listPublicWaitingRooms() });
  });

  app.post('/api/rooms', (req, res) => {
    respond(res, 201, () => {
      const { visibility, language, playerName } = req.body ?? {};
      const { room, player } = rooms.createRoom({ visibility, language, playerName });
      return membership(room, player);
    });
  });

  app.post('/api/rooms/random/join', (req, res) => {
    respond(res, 200, () => {
      const { playerName } = req.body ?? {};
      const { room, player } = rooms.joinRandomRoom({ playerName });
      return membership(room, player);
    });
  });

  app.post('/api/rooms/:roomId/join', (req, res) => {
    respond(res, 200, () => {
      const { playerName } = req.body ?? {};
      const { room, player } = rooms.joinRoom(req.params.roomId, { playerName });
      return membership(room, player);
    });
  });

  app.get('/api/rooms/:roomId', (req, res) => {
    respond(res, 200, () => {
      const room = rooms.getRoom(req.params.roomId);
      if (!room) {
        throw new RoomError('ROOM_NOT_FOUND', 'That room does not exist');
      }
      return { room: serializeRoom(room) };
    });
  });

  app.use(express.static(publicDir));
  app.use('/shared', express.static(sharedDir));

  // Direct room links load the same single-page client shell.
  app.get('/room/:roomId', (req, res) => {
    res.sendFile('index.html', { root: publicDir });
  });

  return app;
}
