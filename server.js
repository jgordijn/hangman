const express = require('express');
const path = require('path');
const { config, getBaseUrl } = require('./src/config');
const {
  createRoom,
  getRoom,
  getRoomByCode,
  joinRoom,
  getLobbyRooms,
  getRandomLobbyRoom,
  leaveRoom,
  canJoinRoom,
  toRoomPublic,
  toRoomDetail,
} = require('./src/rooms');
const { startRound } = require('./src/game');
const { setupWebSocket } = require('./src/ws');
const { Visibility, Language } = require('./src/models');

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

// Get lobby rooms
app.get('/api/lobby', (_req, res) => {
  const rooms = getLobbyRooms().map(toRoomPublic);
  res.json({ rooms });
});

// Create room
app.post('/api/rooms', (req, res) => {
  const { visibility, language, hostName } = req.body;

  if (!visibility || !Object.values(Visibility).includes(visibility)) {
    return res.status(400).json({ error: 'Invalid visibility' });
  }
  if (!language || !Object.values(Language).includes(language)) {
    return res.status(400).json({ error: 'Invalid language' });
  }

  const { room, hostPlayer } = createRoom({ visibility, language, hostName });
  const baseUrl = getBaseUrl();
  const joinUrl = `${baseUrl}/?room=${room.id}`;

  res.status(201).json({
    room: toRoomDetail(room, hostPlayer.id),
    player: hostPlayer,
    joinUrl,
  });
});

// Get room by id
app.get('/api/rooms/:id', (req, res) => {
  const room = getRoom(req.params.id);
  if (!room) {
    return res.status(404).json({ error: 'Room not found' });
  }
  res.json({ room: toRoomPublic(room) });
});

// Join room by id
app.post('/api/rooms/:id/join', (req, res) => {
  const { playerName } = req.body;
  const result = joinRoom(req.params.id, playerName);

  if (result.error) {
    return res.status(400).json({ error: result.error });
  }

  if (result.room.players.length >= 2) {
    startRound(result.room);
  }

  res.json({
    room: toRoomDetail(result.room, result.player.id),
    player: result.player,
  });
});

// Join room by code
app.post('/api/rooms/join-by-code', (req, res) => {
  const { code, playerName } = req.body;
  const room = getRoomByCode(code);

  if (!room) {
    return res.status(404).json({ error: 'Room not found' });
  }

  const result = joinRoom(room.id, playerName);
  if (result.error) {
    return res.status(400).json({ error: result.error });
  }

  if (result.room.players.length >= 2) {
    startRound(result.room);
  }

  res.json({
    room: toRoomDetail(result.room, result.player.id),
    player: result.player,
  });
});

// Join random room
app.post('/api/rooms/join-random', (req, res) => {
  const { playerName } = req.body;
  const room = getRandomLobbyRoom();

  if (!room) {
    return res.status(404).json({ error: 'No public rooms available' });
  }

  const result = joinRoom(room.id, playerName);
  if (result.error) {
    return res.status(400).json({ error: result.error });
  }

  if (result.room.players.length >= 2) {
    startRound(result.room);
  }

  res.json({
    room: toRoomDetail(result.room, result.player.id),
    player: result.player,
  });
});

// Leave room
app.post('/api/rooms/:id/leave', (req, res) => {
  const { playerId } = req.body;
  const result = leaveRoom(req.params.id, playerId);
  res.json({ success: true, room: result.room ? toRoomPublic(result.room) : null });
});

// Serve SPA for all non-API routes
app.get('*', (_req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

let server = null;
if (require.main === module) {
  server = app.listen(config.port, config.host, () => {
    const baseUrl = getBaseUrl();
    console.log(`Hangman server running at ${baseUrl}`);
  });

  setupWebSocket(server);
}

module.exports = { app, server, setupWebSocket };

