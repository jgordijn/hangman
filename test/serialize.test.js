import { describe, it, expect, beforeEach } from 'vitest';
import { RoomManager } from '../server/rooms.js';
import { serializeRoom } from '../server/serialize.js';

let rooms, room, host, guest;

beforeEach(() => {
  rooms = new RoomManager({ pickWord: () => 'cactus' });
  ({ room, player: host } = rooms.createRoom({
    visibility: 'public',
    language: 'en',
    playerName: 'Host',
  }));
});

describe('serializeRoom', () => {
  it('describes a waiting room without any round data', () => {
    expect(serializeRoom(room)).toEqual({
      id: room.id,
      visibility: 'public',
      language: 'en',
      status: 'waiting',
      players: [{ id: host.id, name: 'Host', connected: false }],
      activePlayerId: null,
      round: null,
    });
  });

  it('masks the hidden word during an active round', () => {
    ({ player: guest } = rooms.joinRoom(room.id, { playerName: 'Guest' }));
    rooms.guess(room.id, host.id, 'c');
    const snapshot = serializeRoom(room);
    expect(snapshot.round).toEqual({
      maskedWord: ['c', null, 'c', null, null, null],
      guessedLetters: ['c'],
      wrongGuesses: 0,
      outcome: null,
      word: null,
    });
    expect(JSON.stringify(snapshot)).not.toContain('cactus');
  });

  it('reveals the word once the round has ended', () => {
    ({ player: guest } = rooms.joinRoom(room.id, { playerName: 'Guest' }));
    let current = host.id;
    for (const letter of ['z', 'q', 'w', 'x', 'y', 'p']) {
      rooms.guess(room.id, current, letter);
      current = current === host.id ? guest.id : host.id;
    }
    const snapshot = serializeRoom(room);
    expect(snapshot.round.outcome).toBe('lost');
    expect(snapshot.round.word).toBe('cactus');
  });

  it('reflects player connection presence', () => {
    rooms.setConnected(room.id, host.id, true);
    expect(serializeRoom(room).players[0].connected).toBe(true);
  });
});

describe('setConnected', () => {
  it('ignores unknown rooms and unseated players', () => {
    expect(() => rooms.setConnected('ghost', host.id, true)).not.toThrow();
    expect(() => rooms.setConnected(room.id, 'outsider', true)).not.toThrow();
    expect(serializeRoom(room).players[0].connected).toBe(false);
  });
});
