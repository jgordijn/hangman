import { WebSocketServer } from 'ws';
import { serializeRoom } from './serialize.js';

export function attachSync(httpServer, { rooms, gracePeriodMs = 30000 }) {
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });
  const sockets = new Map(); // roomId -> Map(playerId -> socket)
  const pendingExits = new Map(); // "roomId:playerId" -> removal timer

  function roomSockets(roomId) {
    if (!sockets.has(roomId)) {
      sockets.set(roomId, new Map());
    }
    return sockets.get(roomId);
  }

  function send(ws, message) {
    ws.send(JSON.stringify(message));
  }

  function sendError(ws, code, message) {
    send(ws, { type: 'error', code, message });
  }

  function broadcast(roomId) {
    const room = rooms.getRoom(roomId);
    if (!room) return;
    const message = { type: 'state', room: serializeRoom(room) };
    for (const ws of roomSockets(roomId).values()) {
      send(ws, message);
    }
  }

  function detach(roomId, playerId) {
    const seats = roomSockets(roomId);
    seats.delete(playerId);
    if (seats.size === 0) {
      sockets.delete(roomId);
    }
  }

  function leave(roomId, playerId) {
    rooms.leaveRoom(roomId, playerId);
    detach(roomId, playerId);
    broadcast(roomId);
  }

  wss.on('connection', (ws, req) => {
    const params = new URL(req.url, 'http://localhost').searchParams;
    const roomId = params.get('roomId');
    const playerId = params.get('playerId');

    const room = rooms.getRoom(roomId);
    if (!room) {
      sendError(ws, 'ROOM_NOT_FOUND', 'That room does not exist');
      ws.close();
      return;
    }
    if (!room.players.some((p) => p.id === playerId)) {
      sendError(ws, 'NOT_IN_ROOM', 'You are not seated at this table');
      ws.close();
      return;
    }

    const exitKey = `${roomId}:${playerId}`;
    const pendingExit = pendingExits.get(exitKey);
    if (pendingExit) {
      clearTimeout(pendingExit);
      pendingExits.delete(exitKey);
    }

    roomSockets(roomId).set(playerId, ws);
    rooms.setConnected(roomId, playerId, true);
    broadcast(roomId);

    ws.on('message', (data) => {
      let message;
      try {
        message = JSON.parse(data.toString());
      } catch {
        sendError(ws, 'BAD_MESSAGE', 'Messages must be JSON');
        return;
      }
      try {
        if (message.type === 'guess') {
          rooms.guess(roomId, playerId, message.letter);
          broadcast(roomId);
        } else if (message.type === 'rematch') {
          rooms.rematch(roomId, playerId);
          broadcast(roomId);
        } else if (message.type === 'leave') {
          leave(roomId, playerId);
          ws.close();
        } else {
          sendError(ws, 'BAD_MESSAGE', `Unknown message type "${message.type}"`);
        }
      } catch (err) {
        sendError(ws, err.code ?? 'INTERNAL', err.message);
      }
    });

    ws.on('close', () => {
      // A reconnect may already own this seat; only the current socket cleans up.
      if (roomSockets(roomId).get(playerId) !== ws) return;
      detach(roomId, playerId);
      rooms.setConnected(roomId, playerId, false);
      broadcast(roomId);
      const timer = setTimeout(() => {
        pendingExits.delete(exitKey);
        leave(roomId, playerId);
      }, gracePeriodMs);
      pendingExits.set(exitKey, timer);
    });
  });

  return wss;
}
