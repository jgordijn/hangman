const crypto = require('crypto');
const { Visibility, RoomStatus, GameConfig } = require('./models');

const rooms = new Map();

function generateRoomCode() {
  return crypto.randomBytes(3).toString('hex').toUpperCase();
}

function generateId() {
  return crypto.randomUUID();
}

function createRoom({ visibility, language, hostName }) {
  const id = generateId();
  const code = generateRoomCode();
  const hostPlayer = { id: generateId(), name: hostName || 'Player 1' };

  const room = {
    id,
    code,
    visibility,
    language,
    status: RoomStatus.WAITING,
    players: [hostPlayer],
    currentRound: null,
    maxPlayers: GameConfig.MAX_PLAYERS,
    createdAt: Date.now(),
  };

  rooms.set(id, room);
  return { room, hostPlayer };
}

function getRoom(id) {
  return rooms.get(id) || null;
}

function getRoomByCode(code) {
  for (const room of rooms.values()) {
    if (room.code === code.toUpperCase()) {
      return room;
    }
  }
  return null;
}

function canJoinRoom(room) {
  if (!room) return false;
  if (room.status !== RoomStatus.WAITING) return false;
  if (room.players.length >= room.maxPlayers) return false;
  return true;
}

function joinRoom(roomId, playerName) {
  const room = getRoom(roomId);
  if (!room) return { error: 'Room not found' };
  if (!canJoinRoom(room)) {
    return { error: 'Room is not available for joining' };
  }

  const player = { id: generateId(), name: playerName || `Player ${room.players.length + 1}` };
  room.players.push(player);

  if (room.players.length >= room.maxPlayers) {
    room.status = RoomStatus.PLAYING;
  }

  return { room, player };
}

function getLobbyRooms() {
  const result = [];
  for (const room of rooms.values()) {
    if (room.visibility === Visibility.PUBLIC && canJoinRoom(room)) {
      result.push(room);
    }
  }
  return result;
}

function getRandomLobbyRoom() {
  const eligible = getLobbyRooms();
  if (eligible.length === 0) return null;
  const index = Math.floor(Math.random() * eligible.length);
  return eligible[index];
}

function leaveRoom(roomId, playerId) {
  const room = getRoom(roomId);
  if (!room) return { removed: false };

  const idx = room.players.findIndex(p => p.id === playerId);
  if (idx >= 0) {
    room.players.splice(idx, 1);
  }

  if (room.players.length === 0) {
    rooms.delete(roomId);
    return { removed: true, room: null };
  }

  if (room.status === RoomStatus.PLAYING && room.players.length < room.maxPlayers) {
    room.status = RoomStatus.FINISHED;
    if (room.currentRound) {
      room.currentRound.isComplete = true;
    }
  }

  return { removed: false, room };
}

function setRoomPlaying(room) {
  room.status = RoomStatus.PLAYING;
}

function setRoomFinished(room) {
  room.status = RoomStatus.FINISHED;
}

function resetRoomForRematch(room) {
  room.status = RoomStatus.PLAYING;
  room.currentRound = null;
}

function toRoomPublic(room) {
  return {
    id: room.id,
    code: room.code,
    visibility: room.visibility,
    language: room.language,
    status: room.status,
    playerCount: room.players.length,
    maxPlayers: room.maxPlayers,
    currentRound: room.currentRound,
  };
}

function toRoomDetail(room, playerId = null) {
  return {
    id: room.id,
    code: room.code,
    visibility: room.visibility,
    language: room.language,
    status: room.status,
    players: room.players,
    maxPlayers: room.maxPlayers,
    currentRound: room.currentRound,
    isHost: room.players.length > 0 && room.players[0].id === playerId,
    myPlayerId: playerId,
  };
}

module.exports = {
  rooms,
  createRoom,
  getRoom,
  getRoomByCode,
  canJoinRoom,
  joinRoom,
  getLobbyRooms,
  getRandomLobbyRoom,
  leaveRoom,
  setRoomPlaying,
  setRoomFinished,
  resetRoomForRematch,
  toRoomPublic,
  toRoomDetail,
  generateId,
};
