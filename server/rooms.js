import crypto from 'node:crypto';
import {
  ROOM_STATUS,
  VISIBILITY,
  MAX_PLAYERS,
  isValidVisibility,
  isValidLanguage,
} from '../shared/models.js';
import { createRound, applyGuess } from './game.js';

const FALLBACK_PLAYER_NAME = 'Stranger';

export class RoomError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

function newRoomId() {
  return crypto.randomBytes(4).toString('hex');
}

function newPlayer(playerName) {
  const name = (playerName ?? '').trim() || FALLBACK_PLAYER_NAME;
  return { id: crypto.randomUUID(), name, connected: false };
}

export class RoomManager {
  constructor({ pickWord, random = Math.random }) {
    this.pickWord = pickWord;
    this.random = random;
    this.rooms = new Map();
  }

  createRoom({ visibility, language, playerName }) {
    if (!isValidVisibility(visibility)) {
      throw new RoomError('INVALID_VISIBILITY', `Invalid room visibility "${visibility}"`);
    }
    if (!isValidLanguage(language)) {
      throw new RoomError('INVALID_LANGUAGE', `Invalid room language "${language}"`);
    }
    const player = newPlayer(playerName);
    const room = {
      id: newRoomId(),
      visibility,
      language,
      status: ROOM_STATUS.WAITING,
      players: [player],
      round: null,
      activePlayerId: null,
    };
    this.rooms.set(room.id, room);
    return { room, player };
  }

  getRoom(roomId) {
    return this.rooms.get(roomId);
  }

  joinRoom(roomId, { playerName }) {
    const room = this.rooms.get(roomId);
    if (!room) {
      throw new RoomError('ROOM_NOT_FOUND', 'That room does not exist');
    }
    if (room.players.length >= MAX_PLAYERS) {
      throw new RoomError('ROOM_FULL', 'That room already has two players');
    }
    const player = newPlayer(playerName);
    room.players.push(player);
    // A room always holds at least its host, so a successful join fills it.
    this.#startRound(room);
    return { room, player };
  }

  listPublicWaitingRooms() {
    return [...this.rooms.values()]
      .filter(
        (room) =>
          room.visibility === VISIBILITY.PUBLIC &&
          room.status === ROOM_STATUS.WAITING &&
          room.players.length < MAX_PLAYERS
      )
      .map((room) => ({
        id: room.id,
        language: room.language,
        hostName: room.players[0].name,
        playerCount: room.players.length,
      }));
  }

  joinRandomRoom({ playerName }) {
    const candidates = this.listPublicWaitingRooms();
    if (candidates.length === 0) {
      throw new RoomError('NO_PUBLIC_ROOMS', 'No public rooms are currently available');
    }
    const pick = candidates[Math.floor(this.random() * candidates.length)];
    return this.joinRoom(pick.id, { playerName });
  }

  leaveRoom(roomId, playerId) {
    const room = this.rooms.get(roomId);
    if (!room) return;
    const seat = room.players.findIndex((p) => p.id === playerId);
    if (seat === -1) return;
    room.players.splice(seat, 1);
    if (room.players.length === 0) {
      this.rooms.delete(roomId);
      return;
    }
    room.status = ROOM_STATUS.WAITING;
    room.round = null;
    room.activePlayerId = null;
  }

  guess(roomId, playerId, letter) {
    const room = this.rooms.get(roomId);
    if (!room) {
      throw new RoomError('ROOM_NOT_FOUND', 'That room does not exist');
    }
    if (room.status !== ROOM_STATUS.PLAYING) {
      throw new RoomError('ROUND_NOT_ACTIVE', 'There is no active round in this room');
    }
    if (!room.players.some((p) => p.id === playerId)) {
      throw new RoomError('NOT_IN_ROOM', 'You are not seated at this table');
    }
    if (room.activePlayerId !== playerId) {
      throw new RoomError('NOT_YOUR_TURN', 'It is the other player\'s turn');
    }

    const { correct } = applyGuess(room.round, letter);
    if (room.round.outcome !== null) {
      room.status = ROOM_STATUS.FINISHED;
      room.activePlayerId = null;
    } else {
      room.activePlayerId = room.players.find((p) => p.id !== playerId).id;
    }
    return { room, correct };
  }

  setConnected(roomId, playerId, connected) {
    const player = this.rooms.get(roomId)?.players.find((p) => p.id === playerId);
    if (player) {
      player.connected = connected;
    }
  }

  rematch(roomId, playerId) {
    const room = this.rooms.get(roomId);
    if (!room) {
      throw new RoomError('ROOM_NOT_FOUND', 'That room does not exist');
    }
    if (room.status !== ROOM_STATUS.FINISHED) {
      throw new RoomError('ROUND_NOT_FINISHED', 'The current round has not finished yet');
    }
    if (!room.players.some((p) => p.id === playerId)) {
      throw new RoomError('NOT_IN_ROOM', 'You are not seated at this table');
    }
    this.#startRound(room);
    return { room };
  }

  #startRound(room) {
    room.round = createRound(this.pickWord(room.language));
    room.status = ROOM_STATUS.PLAYING;
    room.activePlayerId = room.players[0].id;
  }
}
