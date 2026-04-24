import { randomUUID } from 'node:crypto';

import {
  GAME_RESULTS,
  MAX_PLAYERS,
  MAX_WRONG_GUESSES,
  createPlayerModel,
  createRoomModel,
  createRoundModel,
  isSupportedLanguage,
  isSupportedVisibility,
  maskWord,
  normalizeGuess,
} from '../shared/models.js';
import { pickWord as defaultPickWord } from './word-lists.js';

function createStoreError(code) {
  const error = new Error(code);
  error.code = code;
  return error;
}

function createListenerHub() {
  const listeners = new Set();

  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    emit(event) {
      for (const listener of [...listeners]) {
        listener(event);
      }
    },
    isEmpty() {
      return listeners.size === 0;
    },
  };
}

function buildShareUrl(baseUrl, roomId) {
  return `${baseUrl.replace(/\/$/, '')}/room/${roomId}`;
}

function nextActivePlayer(players, currentPlayerId) {
  const currentIndex = players.findIndex((player) => player.id === currentPlayerId);
  return players[(currentIndex + 1) % players.length].id;
}

function createPublicRoomSummary(room) {
  return {
    id: room.id,
    shareUrl: room.shareUrl,
    language: room.language,
    occupancy: `${room.players.length}/${MAX_PLAYERS}`,
    visibility: room.visibility,
    status: room.status,
  };
}

export function createRoomStore(options = {}) {
  const baseUrl = options.baseUrl ?? 'http://localhost:3000';
  const createRoomId = options.createRoomId ?? randomUUID;
  const createPlayerId = options.createPlayerId ?? randomUUID;
  const pickWord = options.pickWord ?? ((language) => defaultPickWord(language));
  const rooms = new Map();
  const lobbyHub = createListenerHub();
  const roomHubs = new Map();

  function getRoomHub(roomId) {
    if (!roomHubs.has(roomId)) {
      roomHubs.set(roomId, createListenerHub());
    }

    return roomHubs.get(roomId);
  }

  function emitLobby(type, roomId) {
    lobbyHub.emit({ type, roomId });
  }

  function emitRoom(roomId, type) {
    getRoomHub(roomId).emit({ type, roomId });
  }

  function getRoomOrThrow(roomId) {
    const room = rooms.get(roomId);
    if (!room) {
      throw createStoreError('room_not_found');
    }

    return room;
  }

  function startRound(room) {
    room.round = createRoundModel({
      word: pickWord(room.language),
      activePlayerId: room.players[0].id,
    });
    room.status = 'playing';
  }

  return {
    createRoom({ visibility, language }) {
      if (!isSupportedVisibility(visibility) || !isSupportedLanguage(language)) {
        throw createStoreError('invalid_room_options');
      }

      const roomId = createRoomId();
      const playerId = createPlayerId();
      const shareUrl = buildShareUrl(baseUrl, roomId);
      const room = createRoomModel({
        id: roomId,
        visibility,
        language,
        players: [createPlayerModel({ id: playerId, seat: 1 })],
        round: null,
        shareUrl,
        status: 'waiting',
      });

      rooms.set(roomId, room);
      emitLobby('room_created', roomId);

      return { roomId, playerId, shareUrl };
    },

    getRoom(roomId) {
      return rooms.get(roomId) ?? null;
    },

    listPublicRooms() {
      return [...rooms.values()]
        .filter(
          (room) =>
            room.visibility === 'public' &&
            room.status === 'waiting' &&
            room.players.length < MAX_PLAYERS,
        )
        .map(createPublicRoomSummary);
    },

    isPlayerInRoom(roomId, playerId) {
      const room = rooms.get(roomId);
      return Boolean(room?.players.some((player) => player.id === playerId));
    },

    joinRoom(roomId) {
      const room = getRoomOrThrow(roomId);
      if (room.status !== 'waiting' || room.players.length >= MAX_PLAYERS) {
        throw createStoreError('room_unavailable');
      }

      const playerId = createPlayerId();
      room.players.push(createPlayerModel({ id: playerId, seat: room.players.length + 1 }));
      startRound(room);
      emitRoom(roomId, 'room_joined');
      emitLobby('room_joined', roomId);

      return { roomId, playerId, shareUrl: room.shareUrl };
    },

    joinRandomRoom() {
      const room = this.listPublicRooms()[0];
      if (!room) {
        throw createStoreError('no_public_rooms');
      }

      return this.joinRoom(room.id);
    },

    submitGuess({ roomId, playerId, letter }) {
      const room = getRoomOrThrow(roomId);
      if (room.status !== 'playing' || !room.round) {
        throw createStoreError('round_not_active');
      }

      const guess = normalizeGuess(letter);
      if (!guess) {
        throw createStoreError('invalid_guess');
      }

      if (room.round.activePlayerId !== playerId) {
        throw createStoreError('out_of_turn');
      }

      if (room.round.guessedLetters.includes(guess) || room.round.wrongLetters.includes(guess)) {
        throw createStoreError('duplicate_guess');
      }

      if (room.round.word.includes(guess)) {
        room.round.guessedLetters.push(guess);
        room.round.lastGuess = { letter: guess, outcome: 'correct', playerId };

        if (!maskWord(room.round.word, room.round.guessedLetters).includes('_')) {
          room.round.result = GAME_RESULTS.won;
          room.round.lastGuess.outcome = 'won';
          room.round.activePlayerId = null;
          room.status = 'finished';
        } else {
          room.round.activePlayerId = nextActivePlayer(room.players, playerId);
        }
      } else {
        room.round.wrongLetters.push(guess);
        room.round.lastGuess = { letter: guess, outcome: 'wrong', playerId };

        if (room.round.wrongLetters.length >= MAX_WRONG_GUESSES) {
          room.round.result = GAME_RESULTS.lost;
          room.round.lastGuess.outcome = 'lost';
          room.round.activePlayerId = null;
          room.status = 'finished';
        } else {
          room.round.activePlayerId = nextActivePlayer(room.players, playerId);
        }
      }

      emitRoom(roomId, 'guess_submitted');
      return { outcome: room.round.lastGuess.outcome, room };
    },

    startRematch({ roomId }) {
      const room = getRoomOrThrow(roomId);
      if (room.status !== 'finished' || room.players.length < MAX_PLAYERS) {
        throw createStoreError('rematch_unavailable');
      }

      startRound(room);
      emitRoom(roomId, 'round_rematched');
      return room;
    },

    leaveRoom({ roomId, playerId }) {
      const room = getRoomOrThrow(roomId);
      room.players = room.players.filter((player) => player.id !== playerId);

      if (room.players.length === 0) {
        emitRoom(roomId, 'room_left');
        emitLobby('room_left', roomId);
        rooms.delete(roomId);
        if (getRoomHub(roomId).isEmpty()) {
          roomHubs.delete(roomId);
        }
        return { deleted: true };
      }

      room.status = 'waiting';
      room.round = null;
      emitRoom(roomId, 'room_left');
      emitLobby('room_left', roomId);
      return { deleted: false, room };
    },

    subscribeLobby(listener) {
      return lobbyHub.subscribe(listener);
    },

    subscribeRoom(roomId, listener) {
      return getRoomHub(roomId).subscribe(listener);
    },

    formatMaskedWord(roomId) {
      const room = getRoomOrThrow(roomId);
      return room.round ? maskWord(room.round.word, room.round.guessedLetters) : [];
    },
  };
}
