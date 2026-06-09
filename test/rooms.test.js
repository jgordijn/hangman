import { describe, it, expect, beforeEach } from 'vitest';
import { RoomManager } from '../server/rooms.js';
import { ROOM_STATUS, VISIBILITY, LANGUAGE } from '../shared/models.js';

let rooms;

beforeEach(() => {
  rooms = new RoomManager({ pickWord: () => 'cactus' });
});

describe('room lifecycle', () => {
  it('creates a public room in waiting state with its host seated', () => {
    const { room, player } = rooms.createRoom({
      visibility: VISIBILITY.PUBLIC,
      language: LANGUAGE.ENGLISH,
      playerName: 'Lucky',
    });
    expect(room.status).toBe(ROOM_STATUS.WAITING);
    expect(room.visibility).toBe(VISIBILITY.PUBLIC);
    expect(room.language).toBe(LANGUAGE.ENGLISH);
    expect(room.players).toHaveLength(1);
    expect(room.players[0].id).toBe(player.id);
    expect(room.players[0].name).toBe('Lucky');
    expect(room.round).toBeNull();
  });

  it('creates a private room that stores its visibility', () => {
    const { room } = rooms.createRoom({
      visibility: VISIBILITY.PRIVATE,
      language: LANGUAGE.DUTCH,
      playerName: 'Joe',
    });
    expect(room.visibility).toBe(VISIBILITY.PRIVATE);
    expect(room.language).toBe(LANGUAGE.DUTCH);
  });

  it('assigns each room a unique shareable id', () => {
    const a = rooms.createRoom({ visibility: 'public', language: 'en', playerName: 'A' });
    const b = rooms.createRoom({ visibility: 'public', language: 'en', playerName: 'B' });
    expect(a.room.id).not.toBe(b.room.id);
    expect(a.room.id).toMatch(/^[a-z0-9]+$/);
  });

  it('rejects an invalid visibility', () => {
    expect(() =>
      rooms.createRoom({ visibility: 'secret', language: 'en', playerName: 'A' })
    ).toThrow(/visibility/i);
  });

  it('rejects an invalid language', () => {
    expect(() =>
      rooms.createRoom({ visibility: 'public', language: 'fr', playerName: 'A' })
    ).toThrow(/language/i);
  });

  it('defaults a blank player name to a themed fallback', () => {
    const { room } = rooms.createRoom({ visibility: 'public', language: 'en', playerName: '  ' });
    expect(room.players[0].name).toBe('Stranger');
  });

  it('finds an existing room by id', () => {
    const { room } = rooms.createRoom({ visibility: 'public', language: 'en', playerName: 'A' });
    expect(rooms.getRoom(room.id)).toBe(room);
    expect(rooms.getRoom('nope')).toBeUndefined();
  });

  it('starts playing with a fresh round once the second player joins', () => {
    const { room } = rooms.createRoom({ visibility: 'public', language: 'en', playerName: 'A' });
    rooms.joinRoom(room.id, { playerName: 'B' });
    expect(room.status).toBe(ROOM_STATUS.PLAYING);
    expect(room.round).not.toBeNull();
    expect(room.round.word).toBe('cactus');
  });

  it('removes a room when its last player leaves', () => {
    const { room, player } = rooms.createRoom({
      visibility: 'public',
      language: 'en',
      playerName: 'A',
    });
    rooms.leaveRoom(room.id, player.id);
    expect(rooms.getRoom(room.id)).toBeUndefined();
  });

  it('returns a playing room to waiting with a cleared round when one player leaves', () => {
    const { room } = rooms.createRoom({ visibility: 'public', language: 'en', playerName: 'A' });
    const { player: guest } = rooms.joinRoom(room.id, { playerName: 'B' });
    rooms.leaveRoom(room.id, guest.id);
    expect(room.status).toBe(ROOM_STATUS.WAITING);
    expect(room.round).toBeNull();
    expect(room.players).toHaveLength(1);
  });

  it('ignores leaving a room that does not exist', () => {
    expect(() => rooms.leaveRoom('ghost-room', 'ghost-player')).not.toThrow();
  });

  it('ignores a leave from a player who is not seated in the room', () => {
    const { room } = rooms.createRoom({ visibility: 'public', language: 'en', playerName: 'A' });
    rooms.leaveRoom(room.id, 'not-seated');
    expect(rooms.getRoom(room.id)).toBe(room);
    expect(room.players).toHaveLength(1);
  });
});

describe('direct-link joins and the two-player limit', () => {
  it('lets a guest join a private waiting room by id, as from a direct link', () => {
    const { room } = rooms.createRoom({ visibility: 'private', language: 'nl', playerName: 'A' });
    const { player } = rooms.joinRoom(room.id, { playerName: 'B' });
    expect(room.players.map((p) => p.id)).toContain(player.id);
  });

  it('rejects joining a room that does not exist', () => {
    expect(() => rooms.joinRoom('ghost', { playerName: 'B' })).toThrow(
      expect.objectContaining({ code: 'ROOM_NOT_FOUND' })
    );
  });

  it('rejects joining a room that already has two players', () => {
    const { room } = rooms.createRoom({ visibility: 'public', language: 'en', playerName: 'A' });
    rooms.joinRoom(room.id, { playerName: 'B' });
    expect(() => rooms.joinRoom(room.id, { playerName: 'C' })).toThrow(
      expect.objectContaining({ code: 'ROOM_FULL' })
    );
    expect(room.players).toHaveLength(2);
  });
});

describe('public lobby discovery', () => {
  it('lists public waiting rooms with their language and host', () => {
    const { room } = rooms.createRoom({ visibility: 'public', language: 'nl', playerName: 'A' });
    expect(rooms.listPublicWaitingRooms()).toEqual([
      { id: room.id, language: 'nl', hostName: 'A', playerCount: 1 },
    ]);
  });

  it('excludes private rooms from the lobby', () => {
    rooms.createRoom({ visibility: 'private', language: 'en', playerName: 'A' });
    expect(rooms.listPublicWaitingRooms()).toEqual([]);
  });

  it('excludes rooms that are full or already playing', () => {
    const { room } = rooms.createRoom({ visibility: 'public', language: 'en', playerName: 'A' });
    rooms.joinRoom(room.id, { playerName: 'B' });
    expect(rooms.listPublicWaitingRooms()).toEqual([]);
  });

  it('lists a public room again when it returns to waiting after a player leaves', () => {
    const { room } = rooms.createRoom({ visibility: 'public', language: 'en', playerName: 'A' });
    const { player } = rooms.joinRoom(room.id, { playerName: 'B' });
    rooms.leaveRoom(room.id, player.id);
    expect(rooms.listPublicWaitingRooms()).toHaveLength(1);
  });
});

describe('join random room', () => {
  it('joins the player to an eligible public waiting room', () => {
    const { room } = rooms.createRoom({ visibility: 'public', language: 'en', playerName: 'A' });
    const result = rooms.joinRandomRoom({ playerName: 'B' });
    expect(result.room.id).toBe(room.id);
    expect(room.players).toHaveLength(2);
  });

  it('never assigns the player to a private room', () => {
    rooms.createRoom({ visibility: 'private', language: 'en', playerName: 'A' });
    expect(() => rooms.joinRandomRoom({ playerName: 'B' })).toThrow(
      expect.objectContaining({ code: 'NO_PUBLIC_ROOMS' })
    );
  });

  it('reports no availability when there are no waiting public rooms', () => {
    expect(() => rooms.joinRandomRoom({ playerName: 'B' })).toThrow(
      expect.objectContaining({ code: 'NO_PUBLIC_ROOMS' })
    );
  });

  it('picks among eligible rooms using the injected randomness', () => {
    const fixed = new RoomManager({ pickWord: () => 'cactus', random: () => 0.99 });
    const a = fixed.createRoom({ visibility: 'public', language: 'en', playerName: 'A' });
    const b = fixed.createRoom({ visibility: 'public', language: 'en', playerName: 'B' });
    const result = fixed.joinRandomRoom({ playerName: 'C' });
    expect(result.room.id).toBe(b.room.id);
    expect(a.room.players).toHaveLength(1);
  });
});

describe('shared guessing with alternating turns', () => {
  let room, host, guest;

  beforeEach(() => {
    ({ room, player: host } = rooms.createRoom({
      visibility: 'public',
      language: 'en',
      playerName: 'Host',
    }));
    ({ player: guest } = rooms.joinRoom(room.id, { playerName: 'Guest' }));
  });

  it('gives the first turn to the host when the round starts', () => {
    expect(room.activePlayerId).toBe(host.id);
  });

  it('passes the turn to the other player after a valid guess', () => {
    rooms.guess(room.id, host.id, 'c');
    expect(room.activePlayerId).toBe(guest.id);
    rooms.guess(room.id, guest.id, 'a');
    expect(room.activePlayerId).toBe(host.id);
  });

  it('rejects a guess from the player whose turn it is not', () => {
    expect(() => rooms.guess(room.id, guest.id, 'c')).toThrow(
      expect.objectContaining({ code: 'NOT_YOUR_TURN' })
    );
    expect(room.round.guessedLetters).toEqual([]);
  });

  it('keeps the turn with the same player after a rejected duplicate guess', () => {
    rooms.guess(room.id, host.id, 'c');
    expect(() => rooms.guess(room.id, guest.id, 'c')).toThrow(
      expect.objectContaining({ code: 'DUPLICATE_GUESS' })
    );
    expect(room.activePlayerId).toBe(guest.id);
  });

  it('finishes the room when the word is fully guessed', () => {
    rooms.guess(room.id, host.id, 'c');
    rooms.guess(room.id, guest.id, 'a');
    rooms.guess(room.id, host.id, 't');
    rooms.guess(room.id, guest.id, 'u');
    rooms.guess(room.id, host.id, 's');
    expect(room.status).toBe(ROOM_STATUS.FINISHED);
    expect(room.round.outcome).toBe('won');
    expect(room.activePlayerId).toBeNull();
  });

  it('finishes the room when the wrong-guess limit is reached', () => {
    const wrong = ['z', 'q', 'w', 'x', 'y', 'p'];
    let current = host.id;
    for (const letter of wrong) {
      rooms.guess(room.id, current, letter);
      current = current === host.id ? guest.id : host.id;
    }
    expect(room.status).toBe(ROOM_STATUS.FINISHED);
    expect(room.round.outcome).toBe('lost');
  });

  it('rejects a guess in a room that is not playing', () => {
    const solo = rooms.createRoom({ visibility: 'public', language: 'en', playerName: 'Solo' });
    expect(() => rooms.guess(solo.room.id, solo.player.id, 'a')).toThrow(
      expect.objectContaining({ code: 'ROUND_NOT_ACTIVE' })
    );
  });

  it('rejects a guess for an unknown room', () => {
    expect(() => rooms.guess('ghost', host.id, 'a')).toThrow(
      expect.objectContaining({ code: 'ROOM_NOT_FOUND' })
    );
  });

  it('rejects a guess from someone who is not seated at the table', () => {
    expect(() => rooms.guess(room.id, 'outsider', 'a')).toThrow(
      expect.objectContaining({ code: 'NOT_IN_ROOM' })
    );
  });
});

describe('rematch', () => {
  it('starts a fresh round in the same room with the same language', () => {
    const words = ['cactus', 'saloon'];
    const dutch = new RoomManager({ pickWord: (lang) => `${lang}-${words.shift()}` });
    const { room, player: host } = dutch.createRoom({
      visibility: 'public',
      language: 'nl',
      playerName: 'A',
    });
    const { player: guest } = dutch.joinRoom(room.id, { playerName: 'B' });
    expect(room.round.word).toBe('nl-cactus');

    // Lose the round quickly so a rematch is allowed.
    let current = host.id;
    for (const letter of ['z', 'q', 'w', 'x', 'y', 'p']) {
      dutch.guess(room.id, current, letter);
      current = current === host.id ? guest.id : host.id;
    }

    dutch.rematch(room.id, host.id);
    expect(room.status).toBe(ROOM_STATUS.PLAYING);
    expect(room.round.word).toBe('nl-saloon');
    expect(room.round.guessedLetters).toEqual([]);
    expect(room.round.wrongGuesses).toBe(0);
    expect(room.language).toBe('nl');
    expect(room.activePlayerId).toBe(host.id);
  });

  it('rejects a rematch while a round is still in progress', () => {
    const { room, player } = rooms.createRoom({
      visibility: 'public',
      language: 'en',
      playerName: 'A',
    });
    rooms.joinRoom(room.id, { playerName: 'B' });
    expect(() => rooms.rematch(room.id, player.id)).toThrow(
      expect.objectContaining({ code: 'ROUND_NOT_FINISHED' })
    );
  });

  it('rejects a rematch for an unknown room', () => {
    expect(() => rooms.rematch('ghost', 'someone')).toThrow(
      expect.objectContaining({ code: 'ROOM_NOT_FOUND' })
    );
  });

  it('rejects a rematch from a player who is not seated in the room', () => {
    const { room, player: host } = rooms.createRoom({
      visibility: 'public',
      language: 'en',
      playerName: 'A',
    });
    const { player: guest } = rooms.joinRoom(room.id, { playerName: 'B' });
    rooms.guess(room.id, host.id, 'c');
    rooms.guess(room.id, guest.id, 'a');
    rooms.guess(room.id, host.id, 't');
    rooms.guess(room.id, guest.id, 'u');
    rooms.guess(room.id, host.id, 's');
    expect(() => rooms.rematch(room.id, 'outsider')).toThrow(
      expect.objectContaining({ code: 'NOT_IN_ROOM' })
    );
  });
});

describe('player names', () => {
  it('falls back to the themed name when no name is given at all', () => {
    const { room } = rooms.createRoom({ visibility: 'public', language: 'en' });
    expect(room.players[0].name).toBe('Stranger');
  });
});
