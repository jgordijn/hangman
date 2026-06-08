import { describe, it, expect } from 'vitest';
import { reduce, initialState, type AppState } from '../../src/client/state.js';
import type { RoomView } from '../../src/shared/models.js';

const room: RoomView = {
  id: 'room-1',
  visibility: 'public',
  language: 'en',
  status: 'playing',
  players: [{ id: 'a', name: 'A' }],
  hostId: 'a',
  activePlayerId: 'a',
  game: null,
};

describe('reduce', () => {
  it('stores the player id on welcome', () => {
    expect(reduce(initialState, { type: 'welcome', playerId: 'a' }).playerId).toBe('a');
  });

  it('updates the lobby listing', () => {
    const rooms = [{ id: 'room-1', language: 'en' as const, playerCount: 1 }];
    expect(reduce(initialState, { type: 'lobby', rooms }).rooms).toEqual(rooms);
  });

  it('enters the room view and clears errors on a room update', () => {
    const withError: AppState = {
      ...initialState,
      error: { code: 'x', message: 'y' },
    };
    const next = reduce(withError, {
      type: 'room',
      room,
      roomUrl: 'http://x/room/room-1',
    });
    expect(next.view).toBe('room');
    expect(next.room).toBe(room);
    expect(next.roomUrl).toBe('http://x/room/room-1');
    expect(next.error).toBeNull();
  });

  it('returns to the lobby on left', () => {
    const inRoom: AppState = {
      ...initialState,
      view: 'room',
      room,
      roomUrl: 'http://x',
    };
    const next = reduce(inRoom, { type: 'left' });
    expect(next.view).toBe('lobby');
    expect(next.room).toBeNull();
    expect(next.roomUrl).toBeNull();
  });

  it('records and clears errors', () => {
    const withError = reduce(initialState, {
      type: 'error',
      code: 'room-full',
      message: 'full',
    });
    expect(withError.error).toEqual({ code: 'room-full', message: 'full' });
    expect(reduce(withError, { type: 'clear-error' }).error).toBeNull();
  });

  it('ignores unknown messages', () => {
    const next = reduce(initialState, { type: 'mystery' } as never);
    expect(next).toBe(initialState);
  });
});
