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
