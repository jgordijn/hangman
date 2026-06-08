import { describe, it, expect, beforeEach } from 'vitest';
import { GameServer, type ClientConnection } from '../../src/server/gameServer.js';
import { RoomStore } from '../../src/server/roomStore.js';
import type { ServerMessage } from '../../src/shared/protocol.js';

class FakeConnection implements ClientConnection {
  readonly sent: ServerMessage[] = [];
  constructor(readonly id: string) {}
  send(message: ServerMessage): void {
    this.sent.push(message);
  }
  /** Returns the most recent message of a given type, or undefined. */
  last<T extends ServerMessage['type']>(
    type: T,
  ): Extract<ServerMessage, { type: T }> | undefined {
    for (let i = this.sent.length - 1; i >= 0; i -= 1) {
      if (this.sent[i].type === type) {
        return this.sent[i] as Extract<ServerMessage, { type: T }>;
      }
    }
    return undefined;
  }
}

function deterministicStore() {
  let n = 0;
  return new RoomStore({
    generateId: () => `room-${++n}`,
    random: () => 0,
    now: () => 1000,
  });
}

function raw(message: unknown): string {
  return JSON.stringify(message);
}

describe('GameServer', () => {
  let server: GameServer;
  let store: RoomStore;

  beforeEach(() => {
    store = deterministicStore();
    server = new GameServer({ store, baseUrl: 'http://test.local', defaultName: 'Stranger' });
  });

  function connect(id: string): FakeConnection {
    const conn = new FakeConnection(id);
    server.connect(conn);
    return conn;
  }

  it('welcomes a new connection and sends the current lobby', () => {
    const conn = connect('a');
    expect(conn.sent[0]).toEqual({ type: 'welcome', playerId: 'a' });
    expect(conn.last('lobby')).toEqual({ type: 'lobby', rooms: [] });
  });

  it('creates a room, returns its link, and announces it to the lobby', () => {
    const host = connect('a');
    const observer = connect('b');
    server.handleRaw('a', raw({ type: 'create-room', visibility: 'public', language: 'en', name: 'Belle' }));

    const room = host.last('room');
    expect(room?.room.id).toBe('room-1');
    expect(room?.room.players[0]).toEqual({ id: 'a', name: 'Belle' });
    expect(room?.roomUrl).toBe('http://test.local/room/room-1');
    // The observer still in the lobby sees the new public room appear.
    expect(observer.last('lobby')?.rooms).toEqual([
      { id: 'room-1', language: 'en', playerCount: 1 },
    ]);
  });

  it('defaults the player name when none is provided', () => {
    const host = connect('a');
    server.handleRaw('a', raw({ type: 'create-room', visibility: 'public', language: 'en' }));
    expect(host.last('room')?.room.players[0].name).toBe('Stranger');
  });

  it('responds to a list-rooms request', () => {
    connect('a');
    server.handleRaw('a', raw({ type: 'create-room', visibility: 'public', language: 'nl' }));
    const seeker = connect('b');
    seeker.sent.length = 0;
    server.handleRaw('b', raw({ type: 'list-rooms' }));
    expect(seeker.last('lobby')?.rooms).toEqual([
      { id: 'room-1', language: 'nl', playerCount: 1 },
    ]);
  });

  it('starts a round for both players when the second joins and hides it from the lobby', () => {
    const host = connect('a');
    const guest = connect('b');
    const observer = connect('c');
    server.handleRaw('a', raw({ type: 'create-room', visibility: 'public', language: 'en' }));
    server.handleRaw('b', raw({ type: 'join-room', roomId: 'room-1', name: 'Joe' }));

    expect(host.last('room')?.room.status).toBe('playing');
    expect(guest.last('room')?.room.status).toBe('playing');
    expect(guest.last('room')?.room.players).toHaveLength(2);
    // The lobby no longer lists the now-full room.
    expect(observer.last('lobby')?.rooms).toEqual([]);
  });

  it('reports an error when joining a missing room', () => {
    const guest = connect('b');
    server.handleRaw('b', raw({ type: 'join-room', roomId: 'nope' }));
    expect(guest.last('error')).toEqual({
      type: 'error',
      code: 'room-not-found',
      message: expect.any(String),
    });
  });

  it('assigns a random public room and reports when none are available', () => {
    connect('a');
    server.handleRaw('a', raw({ type: 'create-room', visibility: 'public', language: 'en' }));
    const guest = connect('b');
    server.handleRaw('b', raw({ type: 'join-random', name: 'Kid' }));
    expect(guest.last('room')?.room.id).toBe('room-1');

    const lonely = connect('c');
    server.handleRaw('c', raw({ type: 'join-random' }));
    expect(lonely.last('error')?.code).toBe('no-rooms-available');
  });

  it('rejects creating a room while already in one', () => {
    const host = connect('a');
    server.handleRaw('a', raw({ type: 'create-room', visibility: 'public', language: 'en' }));
    server.handleRaw('a', raw({ type: 'create-room', visibility: 'public', language: 'en' }));
    expect(host.last('error')?.code).toBe('already-in-room');
  });

  it('rejects guessing when not in a room', () => {
    const conn = connect('a');
    server.handleRaw('a', raw({ type: 'guess', letter: 'a' }));
    expect(conn.last('error')?.code).toBe('not-in-room');
  });

  it('broadcasts guesses and enforces turns', () => {
    const host = connect('a');
    const guest = connect('b');
    server.handleRaw('a', raw({ type: 'create-room', visibility: 'public', language: 'en' }));
    server.handleRaw('b', raw({ type: 'join-room', roomId: 'room-1' }));
    const word = store.getRoom('room-1')!.round!.word;

    server.handleRaw('a', raw({ type: 'guess', letter: word[0] }));
    expect(host.last('room')?.room.activePlayerId).toBe('b');
    expect(guest.last('room')?.room.activePlayerId).toBe('b');

    // Host guesses out of turn.
    server.handleRaw('a', raw({ type: 'guess', letter: 'q' }));
    expect(host.last('error')?.code).toBe('not-your-turn');
  });

  it('supports rematch after a finished round', () => {
    const host = connect('a');
    const guest = connect('b');
    server.handleRaw('a', raw({ type: 'create-room', visibility: 'public', language: 'en' }));
    server.handleRaw('b', raw({ type: 'join-room', roomId: 'room-1' }));
    const word = store.getRoom('room-1')!.round!.word;
    const letters = [...new Set(word.split(''))];
    const order = ['a', 'b'];
    letters.forEach((letter, i) => {
      server.handleRaw(order[i % 2], raw({ type: 'guess', letter }));
    });
    expect(store.getRoom('room-1')!.status).toBe('finished');

    server.handleRaw('a', raw({ type: 'rematch' }));
    expect(host.last('room')?.room.status).toBe('playing');
    expect(guest.last('room')?.room.status).toBe('playing');
  });

  it('returns a leaving player to the lobby and reopens the room', () => {
    const host = connect('a');
    const guest = connect('b');
    const observer = connect('c');
    server.handleRaw('a', raw({ type: 'create-room', visibility: 'public', language: 'en' }));
    server.handleRaw('b', raw({ type: 'join-room', roomId: 'room-1' }));

    server.handleRaw('b', raw({ type: 'leave-room' }));
    expect(guest.last('left')).toEqual({ type: 'left' });
    // Remaining host sees the room return to waiting.
    expect(host.last('room')?.room.status).toBe('waiting');
    // The room is joinable again in the lobby.
    expect(observer.last('lobby')?.rooms).toEqual([
      { id: 'room-1', language: 'en', playerCount: 1 },
    ]);
  });

  it('deletes the room when its last player leaves', () => {
    const host = connect('a');
    const observer = connect('b');
    server.handleRaw('a', raw({ type: 'create-room', visibility: 'public', language: 'en' }));
    server.handleRaw('a', raw({ type: 'leave-room' }));
    expect(host.last('left')).toEqual({ type: 'left' });
    expect(store.getRoom('room-1')).toBeUndefined();
    expect(observer.last('lobby')?.rooms).toEqual([]);
  });

  it('cleans up a room when a player disconnects mid-game', () => {
    const host = connect('a');
    connect('b');
    server.handleRaw('a', raw({ type: 'create-room', visibility: 'public', language: 'en' }));
    server.handleRaw('b', raw({ type: 'join-room', roomId: 'room-1' }));

    server.disconnect('b');
    expect(host.last('room')?.room.status).toBe('waiting');
    expect(host.last('room')?.room.players).toHaveLength(1);
  });

  it('ignores disconnects for unknown or lobby-only connections', () => {
    const conn = connect('a');
    const before = conn.sent.length;
    expect(() => server.disconnect('a')).not.toThrow();
    expect(() => server.disconnect('ghost')).not.toThrow();
    expect(conn.sent.length).toBe(before);
  });

  it('rejects malformed raw messages', () => {
    const conn = connect('a');
    server.handleRaw('a', '{not json');
    expect(conn.last('error')?.code).toBe('bad-message');
  });

  it('ignores raw messages from unknown connections', () => {
    expect(() => server.handleRaw('ghost', raw({ type: 'list-rooms' }))).not.toThrow();
  });

  it('reports an internal error code for unexpected Error failures', () => {
    const host = connect('a');
    connect('b');
    server.handleRaw('a', raw({ type: 'create-room', visibility: 'public', language: 'en' }));
    server.handleRaw('b', raw({ type: 'join-room', roomId: 'room-1' }));
    store.guess = () => {
      throw new Error('boom');
    };
    server.handleRaw('a', raw({ type: 'guess', letter: 'a' }));
    expect(host.last('error')).toEqual({
      type: 'error',
      code: 'internal-error',
      message: 'boom',
    });
  });

  it('reports a generic message when a non-Error value is thrown', () => {
    const host = connect('a');
    connect('b');
    server.handleRaw('a', raw({ type: 'create-room', visibility: 'public', language: 'en' }));
    server.handleRaw('b', raw({ type: 'join-room', roomId: 'room-1' }));
    store.guess = () => {
      throw 'kaboom';
    };
    server.handleRaw('a', raw({ type: 'guess', letter: 'a' }));
    expect(host.last('error')).toEqual({
      type: 'error',
      code: 'internal-error',
      message: 'Unexpected server error',
    });
  });
});

describe('GameServer defaults', () => {
  it('works with no options, using an internal store and localhost base url', () => {
    const server = new GameServer();
    const conn = new FakeConnection('solo');
    server.connect(conn);
    server.handleRaw('solo', raw({ type: 'create-room', visibility: 'public', language: 'en' }));
    const room = conn.last('room');
    expect(room?.roomUrl).toMatch(/^http:\/\/localhost:3000\/room\//);
    expect(room?.room.players[0].name).toBe('Stranger');
  });
});
