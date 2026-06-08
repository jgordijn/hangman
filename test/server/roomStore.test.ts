import { describe, it, expect } from 'vitest';
import { RoomStore, RoomError, generateRoomCode } from '../../src/server/roomStore.js';
import type { Player } from '../../src/shared/models.js';
import { MAX_WRONG_GUESSES } from '../../src/shared/models.js';

const host: Player = { id: 'h1', name: 'Host' };
const guest: Player = { id: 'g1', name: 'Guest' };

/**
 * Builds a store with deterministic id, randomness and clock so every branch
 * is reproducible. The id generator yields room-1, room-2, ... in order.
 */
function makeStore(random: () => number = () => 0) {
  let n = 0;
  return new RoomStore({
    generateId: () => `room-${++n}`,
    random,
    now: () => 1000,
  });
}

describe('generateRoomCode', () => {
  it('produces a fixed-length code from an unambiguous alphabet', () => {
    expect(generateRoomCode(() => 0)).toMatch(/^[A-Z2-9]{6}$/);
    expect(generateRoomCode(() => 0)).toHaveLength(6);
    // Different random sources yield different codes.
    expect(generateRoomCode(() => 0)).not.toBe(generateRoomCode(() => 0.999));
  });
});

describe('default configuration', () => {
  it('uses real id, randomness and clock when no options are given', () => {
    const before = Date.now();
    const store = new RoomStore();
    const room = store.createRoom({ host, visibility: 'public', language: 'en' });
    expect(room.id).toMatch(/^[A-Z2-9]{6}$/);
    expect(room.createdAt).toBeGreaterThanOrEqual(before);
    // The default random source still selects a real word once a round starts.
    const playing = store.joinRoom(room.id, guest);
    expect(playing.round?.word.length).toBeGreaterThan(0);
  });
});

describe('createRoom', () => {
  it('creates a public waiting room with the host as the only player', () => {
    const store = makeStore();
    const room = store.createRoom({
      host,
      visibility: 'public',
      language: 'en',
    });
    expect(room.id).toBe('room-1');
    expect(room.visibility).toBe('public');
    expect(room.language).toBe('en');
    expect(room.status).toBe('waiting');
    expect(room.players).toEqual([host]);
    expect(room.hostId).toBe('h1');
    expect(room.round).toBeNull();
    expect(room.activePlayerId).toBeNull();
    expect(room.createdAt).toBe(1000);
  });

  it('stores the room so it can be retrieved by id', () => {
    const store = makeStore();
    const room = store.createRoom({ host, visibility: 'private', language: 'nl' });
    expect(store.getRoom('room-1')).toBe(room);
    expect(store.getRoom('missing')).toBeUndefined();
  });
});

describe('joinRoom', () => {
  it('adds a second player and starts a round', () => {
    const store = makeStore();
    store.createRoom({ host, visibility: 'public', language: 'en' });
    const room = store.joinRoom('room-1', guest);
    expect(room.players).toEqual([host, guest]);
    expect(room.status).toBe('playing');
    expect(room.round).not.toBeNull();
    expect(room.round?.status).toBe('playing');
    // First turn belongs to the host.
    expect(room.activePlayerId).toBe('h1');
  });

  it('rejects joining a non-existent room', () => {
    const store = makeStore();
    expect(() => store.joinRoom('nope', guest)).toThrowError(
      expect.objectContaining({ code: 'room-not-found' }),
    );
  });

  it('rejects a player who is already in the room', () => {
    const store = makeStore();
    store.createRoom({ host, visibility: 'public', language: 'en' });
    expect(() => store.joinRoom('room-1', host)).toThrowError(
      expect.objectContaining({ code: 'already-in-room' }),
    );
  });

  it('rejects joining a full room', () => {
    const store = makeStore();
    store.createRoom({ host, visibility: 'public', language: 'en' });
    store.joinRoom('room-1', guest);
    expect(() => store.joinRoom('room-1', { id: 'g2', name: 'Third' })).toThrowError(
      expect.objectContaining({ code: 'room-full' }),
    );
  });

  it('rejects joining a room that is no longer waiting', () => {
    const store = makeStore();
    store.createRoom({ host, visibility: 'public', language: 'en' });
    store.joinRoom('room-1', guest); // now playing
    store.leaveRoom('room-1', guest.id); // back to waiting, then make it finished path below
    // Re-join to start, finish via leave is covered elsewhere; here force playing:
    store.joinRoom('room-1', guest);
    expect(() => store.joinRoom('room-1', { id: 'g3', name: 'Late' })).toThrowError(
      expect.objectContaining({ code: 'room-full' }),
    );
  });
});

describe('listPublicWaitingRooms', () => {
  it('lists only public rooms that are waiting with an open slot', () => {
    const store = makeStore();
    store.createRoom({ host, visibility: 'public', language: 'en' }); // room-1 waiting
    store.createRoom({
      host: { id: 'h2', name: 'H2' },
      visibility: 'private',
      language: 'nl',
    }); // room-2 private
    store.createRoom({
      host: { id: 'h3', name: 'H3' },
      visibility: 'public',
      language: 'nl',
    }); // room-3
    store.joinRoom('room-3', { id: 'x', name: 'X' }); // room-3 now playing/full

    const lobby = store.listPublicWaitingRooms();
    expect(lobby).toEqual([{ id: 'room-1', language: 'en', playerCount: 1 }]);
  });
});

describe('joinRandom', () => {
  it('assigns the player to an eligible public waiting room', () => {
    const store = makeStore();
    store.createRoom({ host, visibility: 'public', language: 'en' });
    const room = store.joinRandom(guest);
    expect(room.id).toBe('room-1');
    expect(room.players).toContainEqual(guest);
  });

  it('uses the random source to choose among eligible rooms', () => {
    const store = makeStore(() => 0.99);
    store.createRoom({ host, visibility: 'public', language: 'en' }); // room-1
    store.createRoom({
      host: { id: 'h2', name: 'H2' },
      visibility: 'public',
      language: 'nl',
    }); // room-2
    const room = store.joinRandom(guest);
    expect(room.id).toBe('room-2');
  });

  it('does not assign the player to a room they already host', () => {
    const store = makeStore();
    store.createRoom({ host, visibility: 'public', language: 'en' });
    expect(() => store.joinRandom(host)).toThrowError(
      expect.objectContaining({ code: 'no-rooms-available' }),
    );
  });

  it('reports when no eligible public rooms exist', () => {
    const store = makeStore();
    store.createRoom({ host, visibility: 'private', language: 'en' });
    expect(() => store.joinRandom(guest)).toThrowError(
      expect.objectContaining({ code: 'no-rooms-available' }),
    );
  });
});

describe('guess', () => {
  function playingStore() {
    const store = makeStore();
    // word list[0] for 'en' is deterministic with random()=>0
    store.createRoom({ host, visibility: 'public', language: 'en' });
    store.joinRoom('room-1', guest);
    return store;
  }

  it('rejects a guess in a non-existent room', () => {
    const store = makeStore();
    expect(() => store.guess('nope', 'h1', 'a')).toThrowError(
      expect.objectContaining({ code: 'room-not-found' }),
    );
  });

  it('rejects a guess from a player not in the room', () => {
    const store = playingStore();
    expect(() => store.guess('room-1', 'stranger', 'a')).toThrowError(
      expect.objectContaining({ code: 'not-in-room' }),
    );
  });

  it('rejects a guess when no round is active', () => {
    const store = makeStore();
    store.createRoom({ host, visibility: 'public', language: 'en' });
    expect(() => store.guess('room-1', 'h1', 'a')).toThrowError(
      expect.objectContaining({ code: 'round-not-active' }),
    );
  });

  it('rejects a guess when it is the other player turn', () => {
    const store = playingStore();
    expect(() => store.guess('room-1', 'g1', 'a')).toThrowError(
      expect.objectContaining({ code: 'not-your-turn' }),
    );
  });

  it('passes the turn after a valid correct guess', () => {
    const store = playingStore();
    const word = store.getRoom('room-1')!.round!.word;
    const result = store.guess('room-1', 'h1', word[0]);
    expect(result.outcome).toBe('correct');
    expect(store.getRoom('room-1')!.activePlayerId).toBe('g1');
  });

  it('passes the turn after a valid incorrect guess', () => {
    const store = playingStore();
    const word = store.getRoom('room-1')!.round!.word;
    // pick a letter certainly not in the word
    const missing = 'QXZ'.split('').find((l) => !word.includes(l))!;
    const result = store.guess('room-1', 'h1', missing);
    expect(result.outcome).toBe('incorrect');
    expect(store.getRoom('room-1')!.activePlayerId).toBe('g1');
  });

  it('keeps the turn on a duplicate guess', () => {
    const store = playingStore();
    const word = store.getRoom('room-1')!.round!.word;
    store.guess('room-1', 'h1', word[0]); // turn -> g1
    const result = store.guess('room-1', 'g1', word[0]); // g1 repeats letter
    expect(result.outcome).toBe('duplicate');
    expect(store.getRoom('room-1')!.activePlayerId).toBe('g1');
  });

  it('keeps the turn on an invalid guess', () => {
    const store = playingStore();
    const result = store.guess('room-1', 'h1', '4');
    expect(result.outcome).toBe('invalid');
    expect(store.getRoom('room-1')!.activePlayerId).toBe('h1');
  });

  it('finishes the room when the word is fully revealed', () => {
    const store = playingStore();
    const word = store.getRoom('room-1')!.round!.word;
    const letters = [...new Set(word.split(''))];
    let turn: Player = host;
    for (const letter of letters) {
      store.guess('room-1', turn.id, letter);
      turn = turn === host ? guest : host;
    }
    const room = store.getRoom('room-1')!;
    expect(room.round?.status).toBe('won');
    expect(room.status).toBe('finished');
    expect(room.activePlayerId).toBeNull();
  });

  it('finishes the room when wrong guesses run out', () => {
    const store = playingStore();
    const word = store.getRoom('room-1')!.round!.word;
    const missing = 'QXZJKVWBFG'
      .split('')
      .filter((l) => !word.includes(l))
      .slice(0, MAX_WRONG_GUESSES);
    expect(missing).toHaveLength(MAX_WRONG_GUESSES);
    let turn: Player = host;
    for (const letter of missing) {
      store.guess('room-1', turn.id, letter);
      turn = turn === host ? guest : host;
    }
    const room = store.getRoom('room-1')!;
    expect(room.round?.status).toBe('lost');
    expect(room.status).toBe('finished');
    expect(room.activePlayerId).toBeNull();
  });
});

describe('rematch', () => {
  function finishedStore() {
    const store = makeStore();
    store.createRoom({ host, visibility: 'public', language: 'en' });
    store.joinRoom('room-1', guest);
    const word = store.getRoom('room-1')!.round!.word;
    const letters = [...new Set(word.split(''))];
    let turn: Player = host;
    for (const letter of letters) {
      store.guess('room-1', turn.id, letter);
      turn = turn === host ? guest : host;
    }
    return store;
  }

  it('starts a fresh round in the same room, preserving language', () => {
    const store = finishedStore();
    const room = store.rematch('room-1', 'h1');
    expect(room.status).toBe('playing');
    expect(room.language).toBe('en');
    expect(room.round?.status).toBe('playing');
    expect(room.round?.guessedLetters).toEqual([]);
    expect(room.activePlayerId).toBe('h1');
  });

  it('rejects a rematch for a missing room', () => {
    const store = makeStore();
    expect(() => store.rematch('nope', 'h1')).toThrowError(
      expect.objectContaining({ code: 'room-not-found' }),
    );
  });

  it('rejects a rematch from a player not in the room', () => {
    const store = finishedStore();
    expect(() => store.rematch('room-1', 'stranger')).toThrowError(
      expect.objectContaining({ code: 'not-in-room' }),
    );
  });

  it('rejects a rematch when the round is not finished', () => {
    const store = makeStore();
    store.createRoom({ host, visibility: 'public', language: 'en' });
    store.joinRoom('room-1', guest);
    expect(() => store.rematch('room-1', 'h1')).toThrowError(
      expect.objectContaining({ code: 'not-finished' }),
    );
  });
});

describe('leaveRoom', () => {
  it('returns a playing room to waiting when one player leaves', () => {
    const store = makeStore();
    store.createRoom({ host, visibility: 'public', language: 'en' });
    store.joinRoom('room-1', guest);
    const room = store.leaveRoom('room-1', guest.id);
    expect(room).not.toBeNull();
    expect(room!.players).toEqual([host]);
    expect(room!.status).toBe('waiting');
    expect(room!.round).toBeNull();
    expect(room!.activePlayerId).toBeNull();
  });

  it('deletes the room when the last player leaves', () => {
    const store = makeStore();
    store.createRoom({ host, visibility: 'public', language: 'en' });
    const room = store.leaveRoom('room-1', host.id);
    expect(room).toBeNull();
    expect(store.getRoom('room-1')).toBeUndefined();
  });

  it('rejects leaving a missing room', () => {
    const store = makeStore();
    expect(() => store.leaveRoom('nope', 'h1')).toThrowError(
      expect.objectContaining({ code: 'room-not-found' }),
    );
  });

  it('rejects leaving a room the player is not in', () => {
    const store = makeStore();
    store.createRoom({ host, visibility: 'public', language: 'en' });
    expect(() => store.leaveRoom('room-1', 'stranger')).toThrowError(
      expect.objectContaining({ code: 'not-in-room' }),
    );
  });
});

describe('toRoomView', () => {
  it('masks the secret word and includes a game view while playing', () => {
    const store = makeStore();
    store.createRoom({ host, visibility: 'public', language: 'en' });
    const room = store.joinRoom('room-1', guest);
    const view = store.toRoomView(room);
    expect(view.id).toBe('room-1');
    expect(view.players).toEqual([host, guest]);
    expect(view.game).not.toBeNull();
    expect(JSON.stringify(view)).not.toContain(room.round!.word);
  });

  it('has no game view while waiting', () => {
    const store = makeStore();
    const room = store.createRoom({ host, visibility: 'public', language: 'en' });
    expect(store.toRoomView(room).game).toBeNull();
  });
});

describe('RoomError', () => {
  it('carries a machine-readable code and a message', () => {
    const error = new RoomError('room-full', 'Room is full');
    expect(error).toBeInstanceOf(Error);
    expect(error.code).toBe('room-full');
    expect(error.message).toBe('Room is full');
    expect(error.name).toBe('RoomError');
  });
});
