'use strict';

const express = require('express');
const path = require('path');
const http = require('http');
const crypto = require('crypto');

const { RoomManager } = require('./rooms.js');
const { Player } = require('./models.js');
const config = require('./config.js');

function createServerApp() {
  const app = express();
  app.use(express.json());
  
  // Serve public static assets
  app.use(express.static(path.join(__dirname, '..', 'public')));

  // In-memory RoomManager
  const roomManager = new RoomManager();

  // Get eligible public rooms
  app.get('/api/rooms', (req, res) => {
    const allRooms = roomManager.getAllRooms();
    const publicWaitingRooms = allRooms.filter(room => 
      room.visibility === 'public' && 
      room.status === 'waiting' && 
      room.players.length < 2
    );
    
    res.status(200).json(publicWaitingRooms.map(room => ({
      id: room.id,
      visibility: room.visibility,
      language: room.language,
      status: room.status,
      players: room.players.map(p => ({
        name: p.name,
        role: p.role
      }))
    })));
  });

  // Create room endpoint
  app.post('/api/rooms', (req, res) => {
    const { hostName, visibility, language } = req.body || {};
    if (!hostName || typeof hostName !== 'string' || hostName.trim() === '') {
      return res.status(400).json({ error: 'Host name is required' });
    }

    const hostId = crypto.randomUUID();
    const host = new Player(hostId, hostName.trim(), 'host');
    
    const vis = (visibility === 'private') ? 'private' : 'public';
    const lang = (language === 'nl') ? 'nl' : 'en';

    const roomId = roomManager.createRoom(host, vis, lang);
    const roomUrl = `${config.BASE_URL}/room/${roomId}`;

    res.status(201).json({
      roomId,
      playerId: hostId,
      roomUrl
    });
  });

  // Join random public waiting room endpoint
  app.post('/api/rooms/join-random', (req, res) => {
    const { playerName } = req.body || {};
    if (!playerName || typeof playerName !== 'string' || playerName.trim() === '') {
      return res.status(400).json({ error: 'Player name is required' });
    }

    const allRooms = roomManager.getAllRooms();
    const eligibleRooms = allRooms.filter(room => 
      room.visibility === 'public' && 
      room.status === 'waiting' && 
      room.players.length < 2
    );

    if (eligibleRooms.length === 0) {
      return res.status(404).json({ error: 'No public waiting rooms available' });
    }

    // Pick the first available eligible room
    const targetRoom = eligibleRooms[0];
    const playerId = crypto.randomUUID();
    const player = new Player(playerId, playerName.trim(), 'guest');

    targetRoom.addPlayer(player);

    roomManager.notifyRoomChanged(targetRoom.id);

    res.status(200).json({
      success: true,
      roomId: targetRoom.id,
      playerId
    });
  });

  // SSE stream endpoint
  app.get('/api/rooms/:roomId/events', (req, res) => {
    const { roomId } = req.params;
    const room = roomManager.getRoom(roomId);
    if (!room) {
      return res.status(404).json({ error: 'Room not found' });
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    // Initial state push
    res.write(`data: ${JSON.stringify(room.toPublicJSON())}\n\n`);

    roomManager.addListener(roomId, res);

    req.on('close', () => {
      roomManager.removeListener(roomId, res);
    });
  });

  // Join room endpoint (by direct link)
  app.post('/api/rooms/:roomId/join', (req, res) => {
    const { roomId } = req.params;
    const { playerName } = req.body || {};

    if (!playerName || typeof playerName !== 'string' || playerName.trim() === '') {
      return res.status(400).json({ error: 'Player name is required' });
    }

    const room = roomManager.getRoom(roomId);
    if (!room) {
      return res.status(404).json({ error: 'Room not found' });
    }

    const playerId = crypto.randomUUID();
    const player = new Player(playerId, playerName.trim(), 'guest');

    const success = room.addPlayer(player);
    if (!success) {
      return res.status(400).json({ error: 'Room is full' });
    }

    roomManager.notifyRoomChanged(roomId);

    res.status(200).json({
      success: true,
      playerId
    });
  });

  return app;
}

function startServer(port = 3000, host = '0.0.0.0') {
  return new Promise((resolve, reject) => {
    const app = createServerApp();
    const server = http.createServer(app);
    server.listen(port, host, () => {
      resolve(server);
    });
    server.on('error', (err) => {
      reject(err);
    });
  });
}

module.exports = {
  createServerApp,
  startServer
};
