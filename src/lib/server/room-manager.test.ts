import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RoomManager, RoomUnavailableError, type RoomManagerDeps } from './room-manager';
import type { Language, Visibility } from '$lib/shared/models';

function makeDeps(overrides: Partial<RoomManagerDeps> = {}): RoomManagerDeps {
	// Deterministic id + clock for testable output.
	let idCounter = 0;
	let playerCounter = 0;
	return {
		now: () => 1_700_000_000_000,
		nextRoomId: () => `room-${++idCounter}`,
		nextPlayerId: () => `player-${++playerCounter}`,
		pickRandom: (items) => items[0],
		...overrides
	};
}

function createRoom(
	mgr: RoomManager,
	{
		visibility = 'public',
		language = 'en',
		hostName = 'Joe'
	}: { visibility?: Visibility; language?: Language; hostName?: string } = {}
) {
	return mgr.createRoom({ visibility, language, hostName });
}

describe('RoomManager — lifecycle (2.1)', () => {
	it('creates a room in waiting status with one player and no round', () => {
		const mgr = new RoomManager(makeDeps());
		const { room, playerId } = createRoom(mgr);
		expect(room.status).toBe('waiting');
		expect(room.players).toHaveLength(1);
		expect(room.players[0].id).toBe(playerId);
		expect(room.round).toBeNull();
		expect(room.createdAt).toBe(1_700_000_000_000);
	});

	it('looks up a room by id', () => {
		const mgr = new RoomManager(makeDeps());
		const { room } = createRoom(mgr);
		expect(mgr.getRoom(room.id)).toEqual(room);
	});

	it('returns undefined for an unknown room id', () => {
		const mgr = new RoomManager(makeDeps());
		expect(mgr.getRoom('nope')).toBeUndefined();
	});

	it('transitions from waiting to playing when a second player joins', () => {
		const mgr = new RoomManager(makeDeps());
		const { room } = createRoom(mgr);
		const result = mgr.joinRoom(room.id, { playerName: 'Averell' });
		expect(result.room.status).toBe('playing');
		expect(result.room.players).toHaveLength(2);
	});

	it('marks a room as finished via markFinished', () => {
		const mgr = new RoomManager(makeDeps());
		const { room } = createRoom(mgr);
		mgr.joinRoom(room.id, { playerName: 'Averell' });
		const finished = mgr.markFinished(room.id);
		expect(finished.status).toBe('finished');
	});

	it('markFinished throws for an unknown room', () => {
		const mgr = new RoomManager(makeDeps());
		expect(() => mgr.markFinished('missing')).toThrow(RoomUnavailableError);
	});
});

describe('RoomManager — create & direct-link join (2.2)', () => {
	it('stores both visibility and language on created rooms', () => {
		const mgr = new RoomManager(makeDeps());
		const { room: pubEn } = createRoom(mgr, { visibility: 'public', language: 'en' });
		const { room: prvNl } = createRoom(mgr, { visibility: 'private', language: 'nl' });
		expect(pubEn.visibility).toBe('public');
		expect(pubEn.language).toBe('en');
		expect(prvNl.visibility).toBe('private');
		expect(prvNl.language).toBe('nl');
	});

	it('rejects an empty host name', () => {
		const mgr = new RoomManager(makeDeps());
		expect(() =>
			mgr.createRoom({ visibility: 'public', language: 'en', hostName: '' })
		).toThrow(/name/);
	});

	it('allows joining a waiting room through its id (direct link)', () => {
		const mgr = new RoomManager(makeDeps());
		const { room } = createRoom(mgr, { visibility: 'private' });
		const result = mgr.joinRoom(room.id, { playerName: 'Averell' });
		expect(result.room.players.map((p) => p.name)).toEqual(['Joe', 'Averell']);
	});

	it('rejects joining a room that already has two players', () => {
		const mgr = new RoomManager(makeDeps());
		const { room } = createRoom(mgr);
		mgr.joinRoom(room.id, { playerName: 'Averell' });
		expect(() => mgr.joinRoom(room.id, { playerName: 'William' })).toThrow(
			RoomUnavailableError
		);
	});

	it('rejects joining an unknown room id', () => {
		const mgr = new RoomManager(makeDeps());
		expect(() => mgr.joinRoom('nope', { playerName: 'Averell' })).toThrow(
			RoomUnavailableError
		);
	});

	it('rejects joining a finished room', () => {
		const mgr = new RoomManager(makeDeps());
		const { room } = createRoom(mgr);
		mgr.joinRoom(room.id, { playerName: 'Averell' });
		mgr.markFinished(room.id);
		expect(() => mgr.joinRoom(room.id, { playerName: 'Jack' })).toThrow(RoomUnavailableError);
	});

	it('rejects joining with an empty player name', () => {
		const mgr = new RoomManager(makeDeps());
		const { room } = createRoom(mgr);
		expect(() => mgr.joinRoom(room.id, { playerName: '' })).toThrow(/name/);
	});
});

describe('RoomManager — lobby discovery (2.3)', () => {
	it('lists only public waiting rooms', () => {
		const mgr = new RoomManager(makeDeps());
		const { room: publicWaiting } = createRoom(mgr, { visibility: 'public' });
		createRoom(mgr, { visibility: 'private' });
		const { room: fullRoom } = createRoom(mgr, { visibility: 'public' });
		mgr.joinRoom(fullRoom.id, { playerName: 'Averell' }); // becomes playing

		const summaries = mgr.listPublicWaitingRooms();
		expect(summaries.map((s) => s.id)).toEqual([publicWaiting.id]);
		expect(summaries[0]).toMatchObject({
			visibility: 'public',
			status: 'waiting',
			language: 'en',
			playerCount: 1
		});
	});

	it('excludes finished rooms from the lobby', () => {
		const mgr = new RoomManager(makeDeps());
		const { room } = createRoom(mgr, { visibility: 'public' });
		mgr.joinRoom(room.id, { playerName: 'A' });
		mgr.markFinished(room.id);
		expect(mgr.listPublicWaitingRooms()).toEqual([]);
	});
});

describe('RoomManager — random join (2.4)', () => {
	it('places a player into a public waiting room', () => {
		const pickRandom = vi.fn((items: unknown[]) => items[0]);
		const mgr = new RoomManager(makeDeps({ pickRandom: pickRandom as never }));
		const { room } = createRoom(mgr, { visibility: 'public' });
		const result = mgr.joinRandomRoom({ playerName: 'Averell' });
		expect(result).not.toBeNull();
		expect(result?.room.id).toBe(room.id);
		expect(result?.room.status).toBe('playing');
		expect(pickRandom).toHaveBeenCalledOnce();
	});

	it('returns null when no public waiting rooms exist', () => {
		const mgr = new RoomManager(makeDeps());
		createRoom(mgr, { visibility: 'private' });
		expect(mgr.joinRandomRoom({ playerName: 'Averell' })).toBeNull();
	});

	it('does not select private rooms even when they are waiting', () => {
		const mgr = new RoomManager(makeDeps());
		createRoom(mgr, { visibility: 'private' });
		expect(mgr.joinRandomRoom({ playerName: 'Averell' })).toBeNull();
	});

	it('does not select rooms that are already full', () => {
		const mgr = new RoomManager(makeDeps());
		const { room } = createRoom(mgr, { visibility: 'public' });
		mgr.joinRoom(room.id, { playerName: 'Averell' });
		expect(mgr.joinRandomRoom({ playerName: 'William' })).toBeNull();
	});

	it('uses the provided pickRandom to choose among eligible rooms', () => {
		const pickRandom = vi.fn((items: unknown[]) => items[1]);
		const mgr = new RoomManager(makeDeps({ pickRandom: pickRandom as never }));
		createRoom(mgr, { visibility: 'public' });
		const { room: second } = createRoom(mgr, { visibility: 'public' });
		const result = mgr.joinRandomRoom({ playerName: 'Averell' });
		expect(result?.room.id).toBe(second.id);
	});
});

describe('RoomManager — leaving rooms', () => {
	it('removes a player and keeps the room waiting if others remain', () => {
		const mgr = new RoomManager(makeDeps());
		const { room, playerId: host } = createRoom(mgr);
		const { playerId: guest } = mgr.joinRoom(room.id, { playerName: 'Averell' });
		const after = mgr.leaveRoom(room.id, guest);
		expect(after?.players.map((p) => p.id)).toEqual([host]);
		expect(after?.status).toBe('waiting');
	});

	it('deletes the room when the last player leaves', () => {
		const mgr = new RoomManager(makeDeps());
		const { room, playerId } = createRoom(mgr);
		const after = mgr.leaveRoom(room.id, playerId);
		expect(after).toBeNull();
		expect(mgr.getRoom(room.id)).toBeUndefined();
	});

	it('leaving an unknown room throws', () => {
		const mgr = new RoomManager(makeDeps());
		expect(() => mgr.leaveRoom('nope', 'p')).toThrow(RoomUnavailableError);
	});

	it('leaving with an unknown player id throws', () => {
		const mgr = new RoomManager(makeDeps());
		const { room } = createRoom(mgr);
		expect(() => mgr.leaveRoom(room.id, 'ghost')).toThrow(/player/);
	});

	it('leaving a finished room keeps the remaining room finished', () => {
		const mgr = new RoomManager(makeDeps());
		const { room, playerId: host } = createRoom(mgr);
		mgr.joinRoom(room.id, { playerName: 'Averell' });
		mgr.markFinished(room.id);
		const after = mgr.leaveRoom(room.id, host);
		expect(after?.status).toBe('finished');
	});
});

describe('RoomManager — event emission', () => {
	it('emits "room-updated" when a room changes', () => {
		const mgr = new RoomManager(makeDeps());
		const listener = vi.fn();
		const { room } = createRoom(mgr);
		mgr.on('room-updated', listener);
		mgr.joinRoom(room.id, { playerName: 'Averell' });
		expect(listener).toHaveBeenCalledWith(expect.objectContaining({ id: room.id, status: 'playing' }));
	});

	it('emits "room-deleted" when the last player leaves', () => {
		const mgr = new RoomManager(makeDeps());
		const { room, playerId } = createRoom(mgr);
		const listener = vi.fn();
		mgr.on('room-deleted', listener);
		mgr.leaveRoom(room.id, playerId);
		expect(listener).toHaveBeenCalledWith(room.id);
	});

	it('off() removes a listener', () => {
		const mgr = new RoomManager(makeDeps());
		const listener = vi.fn();
		mgr.on('room-updated', listener);
		mgr.off('room-updated', listener);
		const { room } = createRoom(mgr);
		mgr.joinRoom(room.id, { playerName: 'Averell' });
		expect(listener).not.toHaveBeenCalled();
	});
});

describe('RoomManager — defaults', () => {
	it('uses crypto.randomUUID and Math.random when no deps are provided', () => {
		const mgr = new RoomManager();
		const { room, playerId } = createRoom(mgr);
		expect(room.id).toMatch(/./);
		expect(playerId).toMatch(/./);
		expect(room.id).not.toBe(playerId);
		expect(typeof room.createdAt).toBe('number');
	});

	it('default pickRandom selects from non-empty arrays', () => {
		// Two public rooms so joinRandomRoom has choices; we just check it returns one.
		const mgr = new RoomManager();
		createRoom(mgr);
		createRoom(mgr);
		const result = mgr.joinRandomRoom({ playerName: 'X' });
		expect(result).not.toBeNull();
	});
});

describe('RoomUnavailableError', () => {
	it('carries a reason code', () => {
		const err = new RoomUnavailableError('full');
		expect(err.reason).toBe('full');
		expect(err).toBeInstanceOf(Error);
	});
});

describe('RoomManager — updateRoom', () => {
	it('replaces the room state and emits room-updated', () => {
		const mgr = new RoomManager(makeDeps());
		const listener = vi.fn();
		const { room } = createRoom(mgr);
		mgr.on('room-updated', listener);
		const next = { ...room, status: 'finished' as const };
		const result = mgr.updateRoom(next);
		expect(result).toEqual(next);
		expect(mgr.getRoom(room.id)).toEqual(next);
		expect(listener).toHaveBeenCalledWith(next);
	});

	it('throws RoomUnavailableError for unknown rooms', () => {
		const mgr = new RoomManager(makeDeps());
		const { room } = createRoom(mgr);
		expect(() => mgr.updateRoom({ ...room, id: 'missing' })).toThrow(RoomUnavailableError);
	});
});

// Reset module-level counters between suites for determinism.
beforeEach(() => {
	vi.restoreAllMocks();
});
