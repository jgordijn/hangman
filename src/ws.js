const { WebSocketServer } = require('ws');
const {
  getRoom,
  joinRoom,
  leaveRoom,
  setRoomPlaying,
  toRoomDetail,
} = require('./rooms');
const { startRound, processGuess, rematch } = require('./game');

const connections = new Map();

function setupWebSocket(server) {
  const wss = new WebSocketServer({ noServer: true });

  wss.on('connection', (ws, req, playerId, roomId) => {
    connections.set(playerId, { ws, roomId, playerId });

    const room = getRoom(roomId);
    if (room) {
      broadcastRoomState(room);
    }

    ws.on('message', (data) => {
      try {
        const message = JSON.parse(data.toString());
        handleMessage(playerId, roomId, message);
      } catch (err) {
        ws.send(JSON.stringify({ type: 'error', message: 'Invalid message' }));
      }
    });

    ws.on('close', () => {
      connections.delete(playerId);
      const room = getRoom(roomId);
      if (room) {
        const stillInRoom = room.players.some(p => p.id === playerId);
        if (stillInRoom) {
          leaveRoom(roomId, playerId);
          broadcastRoomState(room);
        }
      }
    });

    ws.on('error', () => {
      connections.delete(playerId);
    });
  });

  server.on('upgrade', (request, socket, head) => {
    const url = new URL(request.url, `http://${request.headers.host}`);
    const roomId = url.searchParams.get('roomId');
    const playerId = url.searchParams.get('playerId');

    if (!roomId || !playerId) {
      socket.destroy();
      return;
    }

    wss.handleUpgrade(request, socket, head, (ws) => {
      wss.emit('connection', ws, request, playerId, roomId);
    });
  });

  return wss;
}

function handleMessage(playerId, roomId, message) {
  const room = getRoom(roomId);
  if (!room) return;

  switch (message.type) {
    case 'guess': {
      const result = processGuess(room, playerId, message.letter);
      if (result.success) {
        broadcastRoomState(room);
      } else {
        sendToPlayer(playerId, { type: 'guessError', error: result.error });
      }
      break;
    }
    case 'startGame': {
      if (room.players.length >= 2 && !room.currentRound) {
        startRound(room);
        broadcastRoomState(room);
      }
      break;
    }
    case 'rematch': {
      if (room.status === 'finished') {
        rematch(room);
        broadcastRoomState(room);
      }
      break;
    }
    case 'leave': {
      leaveRoom(roomId, playerId);
      const conn = connections.get(playerId);
      if (conn && conn.ws.readyState === 1) {
        conn.ws.close();
      }
      connections.delete(playerId);
      const updatedRoom = getRoom(roomId);
      if (updatedRoom) {
        broadcastRoomState(updatedRoom);
      }
      break;
    }
    default:
      break;
  }
}

function broadcastRoomState(room) {
  const payload = {
    type: 'roomUpdate',
    room: toRoomDetail(room),
  };
  const json = JSON.stringify(payload);

  for (const player of room.players) {
    const conn = connections.get(player.id);
    if (conn && conn.ws.readyState === 1) {
      try {
        conn.ws.send(json);
      } catch (e) {
        // ignore
      }
    }
  }
}

function sendToPlayer(playerId, message) {
  const conn = connections.get(playerId);
  if (conn && conn.ws.readyState === 1) {
    try {
      conn.ws.send(JSON.stringify(message));
    } catch (e) {
      // ignore
    }
  }
}

module.exports = { setupWebSocket, broadcastRoomState };
