import crypto from 'node:crypto';
import {
  MAX_PLAYERS,
  MAX_WRONG_GUESSES,
  normalizeLanguage,
  normalizeLetter,
  normalizeVisibility,
  sanitizeName,
} from './models.js';
import { pickWord as defaultPickWord } from './wordBank.js';

function now() {
  return Date.now();
}

function createId(length = 10) {
  return crypto.randomBytes(length).toString('hex').slice(0, length);
}

function createToken() {
  return crypto.randomBytes(24).toString('hex');
}

function buildMaskedWord(word, correctLetters) {
  const revealed = new Set(correctLetters);
  return word.split('').map((letter) => (revealed.has(letter) ? letter.toUpperCase() : '_'));
}

function uniqueLetters(word) {
  return [...new Set(word.split(''))];
}

function buildRoomName(hostName, roomCode) {
  const firstName = hostName.split(' ')[0];
  return `${firstName}'s Posse ${roomCode.toUpperCase()}`;
}

export class RoomStore {
  constructor({ pickWord = defaultPickWord, roomTtlMs = 1000 * 60 * 30 } = {}) {
    this.pickWord = pickWord;
    this.roomTtlMs = roomTtlMs;
    this.rooms = new Map();
    this.eventSequence = 0;
  }

  createRoom({ hostName, visibility, language }) {
    const roomId = createId(8);
    const roomCode = roomId.slice(0, 4).toUpperCase();
    const host = this.createPlayer(hostName, true);
    const room = {
      id: roomId,
      code: roomCode,
      name: buildRoomName(host.name, roomCode),
      visibility: normalizeVisibility(visibility),
      language: normalizeLanguage(language),
      status: 'waiting',
      players: [host],
      round: null,
      nextStartingPlayerIndex: 0,
      createdAt: now(),
      updatedAt: now(),
      lastEvent: this.createEvent('room-created', { roomId }),
    };

    this.rooms.set(roomId, room);
    return { room, player: host };
  }

  createPlayer(name, isHost = false) {
    return {
      id: createId(10),
      token: createToken(),
      name: sanitizeName(name, isHost ? 'Sheriff' : 'Cowpoke'),
      isHost,
      connected: false,
      socketId: null,
    };
  }

  getRoom(roomId) {
    return this.rooms.get(roomId) || null;
  }

  assertRoom(roomId) {
    const room = this.getRoom(roomId);

    if (!room) {
      const error = new Error('Room not found.');
      error.statusCode = 404;
      throw error;
    }

    return room;
  }

  assertPlayer(room, playerId) {
    const player = room.players.find((entry) => entry.id === playerId);

    if (!player) {
      const error = new Error('Player not found in room.');
      error.statusCode = 403;
      throw error;
    }

    return player;
  }

  canJoin(room) {
    return room.status === 'waiting' && room.players.length < MAX_PLAYERS;
  }

  getLobbyRooms(baseUrl = '') {
    return [...this.rooms.values()]
      .filter((room) => room.visibility === 'public' && this.canJoin(room))
      .sort((left, right) => left.createdAt - right.createdAt)
      .map((room) => this.toLobbyRoom(room, baseUrl));
  }

  toLobbyRoom(room, baseUrl = '') {
    return {
      id: room.id,
      code: room.code,
      name: room.name,
      visibility: room.visibility,
      language: room.language,
      status: room.status,
      playerCount: room.players.length,
      maxPlayers: MAX_PLAYERS,
      joinUrl: this.buildJoinUrl(room.id, baseUrl),
      hostName: room.players[0]?.name ?? 'Sheriff',
      createdAt: room.createdAt,
    };
  }

  buildJoinUrl(roomId, baseUrl = '') {
    return `${baseUrl}/room/${roomId}`.replace(/([^:]\/)\/+/, '$1');
  }

  getCurrentTurnPlayer(room) {
    if (!room.round?.currentTurnPlayerId) {
      return null;
    }

    return room.players.find((player) => player.id === room.round.currentTurnPlayerId) || null;
  }

  toClientRoom(room, baseUrl = '') {
    const currentTurnPlayer = this.getCurrentTurnPlayer(room);
    const round = room.round
      ? {
          maskedWord: buildMaskedWord(room.round.word, room.round.correctLetters),
          guessedLetters: [...room.round.guessedLetters],
          correctLetters: [...room.round.correctLetters],
          wrongLetters: [...room.round.wrongLetters],
          wrongCount: room.round.wrongLetters.length,
          maxWrongGuesses: room.round.maxWrongGuesses,
          outcome: room.round.outcome,
          currentTurnPlayerId: room.round.currentTurnPlayerId || null,
          currentTurnPlayerName: currentTurnPlayer?.name || null,
          turnNumber: room.round.turnNumber,
          revealedWord: room.status === 'finished' ? room.round.word.toUpperCase() : null,
        }
      : null;

    return {
      id: room.id,
      code: room.code,
      name: room.name,
      visibility: room.visibility,
      language: room.language,
      status: room.status,
      joinUrl: this.buildJoinUrl(room.id, baseUrl),
      playerCount: room.players.length,
      maxPlayers: MAX_PLAYERS,
      players: room.players.map((player) => ({
        id: player.id,
        name: player.name,
        isHost: player.isHost,
        connected: player.connected,
        currentTurn: room.round?.currentTurnPlayerId === player.id,
      })),
      round,
      event: room.lastEvent,
      canJoin: this.canJoin(room),
      createdAt: room.createdAt,
      updatedAt: room.updatedAt,
    };
  }

  getRoomAccess(roomId, { playerId, token, baseUrl = '' } = {}) {
    const room = this.getRoom(roomId);

    if (!room) {
      return {
        found: false,
        reason: 'missing',
      };
    }

    const player = playerId && token ? room.players.find((entry) => entry.id === playerId && entry.token === token) : null;
    const joinable = this.canJoin(room);

    return {
      found: true,
      knownPlayer: Boolean(player),
      joinable,
      reason: joinable ? 'joinable' : room.status === 'waiting' ? 'full' : 'in-progress',
      room: this.toClientRoom(room, baseUrl),
      player: player ? this.toClientPlayer(player) : null,
    };
  }

  toClientPlayer(player) {
    return {
      id: player.id,
      token: player.token,
      name: player.name,
      isHost: player.isHost,
    };
  }

  joinRoom(roomId, { playerName }) {
    const room = this.assertRoom(roomId);

    if (!this.canJoin(room)) {
      const error = new Error('This room is unavailable for joining.');
      error.statusCode = 409;
      throw error;
    }

    const player = this.createPlayer(playerName, false);
    room.players.push(player);
    room.updatedAt = now();
    room.lastEvent = this.createEvent('player-joined', { playerId: player.id });

    if (room.players.length === MAX_PLAYERS) {
      this.startRound(room);
    }

    return { room, player };
  }

  joinRandomRoom({ playerName }) {
    const candidates = [...this.rooms.values()].filter((room) => room.visibility === 'public' && this.canJoin(room));

    if (candidates.length === 0) {
      const error = new Error('No public rooms are waiting right now.');
      error.statusCode = 409;
      throw error;
    }

    const room = candidates[Math.floor(Math.random() * candidates.length)];
    return this.joinRoom(room.id, { playerName });
  }

  startRound(room) {
    const word = this.pickWord(room.language);
    const startingIndex = room.nextStartingPlayerIndex % room.players.length;
    const startingPlayer = room.players[startingIndex];

    room.round = {
      word,
      guessedLetters: [],
      correctLetters: [],
      wrongLetters: [],
      maxWrongGuesses: MAX_WRONG_GUESSES,
      outcome: null,
      currentTurnPlayerId: startingPlayer?.id || null,
      turnNumber: 1,
    };
    room.status = 'playing';
    room.nextStartingPlayerIndex = (startingIndex + 1) % room.players.length;
    room.updatedAt = now();
    room.lastEvent = this.createEvent('round-started', {
      language: room.language,
      playerId: startingPlayer?.id || null,
    });
  }

  getNextPlayer(room, playerId) {
    if (room.players.length < 2) {
      return null;
    }

    const currentIndex = room.players.findIndex((player) => player.id === playerId);
    if (currentIndex === -1) {
      return room.players[0] || null;
    }

    return room.players[(currentIndex + 1) % room.players.length] || null;
  }

  submitGuess(roomId, playerId, rawLetter) {
    const room = this.assertRoom(roomId);
    const player = this.assertPlayer(room, playerId);

    if (room.status !== 'playing' || !room.round) {
      const error = new Error('No active round is running.');
      error.statusCode = 409;
      throw error;
    }

    if (room.round.currentTurnPlayerId && room.round.currentTurnPlayerId !== playerId) {
      const expectedPlayer = this.getCurrentTurnPlayer(room);
      const error = new Error(`It's ${expectedPlayer?.name || 'the other player'}'s turn.`);
      error.statusCode = 409;
      throw error;
    }

    const letter = normalizeLetter(rawLetter);

    if (!letter) {
      const error = new Error('Please guess one letter.');
      error.statusCode = 400;
      throw error;
    }

    if (room.round.guessedLetters.includes(letter)) {
      return { room, duplicate: true, letter, player };
    }

    room.round.guessedLetters.push(letter);

    if (room.round.word.includes(letter)) {
      room.round.correctLetters.push(letter);
      room.lastEvent = this.createEvent('correct-guess', { letter, playerId });
    } else {
      room.round.wrongLetters.push(letter);
      room.lastEvent = this.createEvent('wrong-guess', { letter, playerId });
    }

    const solved = uniqueLetters(room.round.word).every((entry) => room.round.correctLetters.includes(entry));

    if (solved) {
      room.status = 'finished';
      room.round.outcome = 'won';
      room.round.currentTurnPlayerId = null;
      room.lastEvent = this.createEvent('round-won', { letter, playerId });
    } else if (room.round.wrongLetters.length >= room.round.maxWrongGuesses) {
      room.status = 'finished';
      room.round.outcome = 'lost';
      room.round.currentTurnPlayerId = null;
      room.lastEvent = this.createEvent('round-lost', { letter, playerId });
    } else {
      const nextPlayer = this.getNextPlayer(room, player.id);
      room.round.currentTurnPlayerId = nextPlayer?.id || null;
      room.round.turnNumber += 1;
      room.lastEvent = this.createEvent(room.round.word.includes(letter) ? 'correct-guess' : 'wrong-guess', {
        letter,
        playerId,
        nextPlayerId: nextPlayer?.id || null,
      });
    }

    room.updatedAt = now();
    return { room, duplicate: false, letter, player };
  }

  requestRematch(roomId, playerId) {
    const room = this.assertRoom(roomId);
    this.assertPlayer(room, playerId);

    if (room.players.length < MAX_PLAYERS) {
      const error = new Error('A rematch needs two players in the room.');
      error.statusCode = 409;
      throw error;
    }

    this.startRound(room);
    room.lastEvent = this.createEvent('rematch-started', {
      language: room.language,
      playerId: room.round.currentTurnPlayerId,
    });
    return room;
  }

  attachPlayerSocket(roomId, playerId, token, socketId) {
    const room = this.assertRoom(roomId);
    const player = room.players.find((entry) => entry.id === playerId && entry.token === token);

    if (!player) {
      const error = new Error('Room credentials are invalid.');
      error.statusCode = 401;
      throw error;
    }

    player.connected = true;
    player.socketId = socketId;
    room.updatedAt = now();
    return { room, player };
  }

  detachPlayerSocket(roomId, playerId, socketId) {
    const room = this.getRoom(roomId);

    if (!room) {
      return null;
    }

    const player = room.players.find((entry) => entry.id === playerId);

    if (!player || player.socketId !== socketId) {
      return room;
    }

    player.connected = false;
    player.socketId = null;
    room.updatedAt = now();
    room.lastEvent = this.createEvent('player-disconnected', { playerId });
    return room;
  }

  cleanupInactiveRooms() {
    const cutoff = now() - this.roomTtlMs;

    for (const [roomId, room] of this.rooms.entries()) {
      const allDisconnected = room.players.every((player) => !player.connected);
      if (allDisconnected && room.updatedAt < cutoff) {
        this.rooms.delete(roomId);
      }
    }
  }

  createEvent(type, payload = {}) {
    this.eventSequence += 1;
    return {
      id: this.eventSequence,
      type,
      createdAt: now(),
      ...payload,
    };
  }
}
