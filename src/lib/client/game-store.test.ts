import { describe, expect, it, vi, beforeEach } from 'vitest';
import { createGameStore } from './game-store';
import type { OutgoingMessage } from '$lib/shared/messages';

class FakeSocket {
	readyState = 0;
	sent: string[] = [];
	onopen: (() => void) | null = null;
	onmessage: ((ev: { data: string }) => void) | null = null;
	onclose: (() => void) | null = null;
	send = (data: string) => {
		this.sent.push(data);
	};
	close = () => {
		this.readyState = 3;
		this.onclose?.();
	};
	simulateOpen() {
		this.readyState = 1;
		this.onopen?.();
	}
	simulate(msg: OutgoingMessage) {
		this.onmessage?.({ data: JSON.stringify(msg) });
	}
}

function setup() {
	const sock = new FakeSocket();
	const factory = vi.fn().mockReturnValue(sock);
	const store = createGameStore({
		socketFactory: factory as unknown as () => FakeSocket
	});
	return { store, sock, factory };
}

describe('gameStore — initial state', () => {
	it('starts in "connecting" with empty lobby and no room', () => {
		const { store } = setup();
		const s = store.snapshot();
		expect(s.connection).toBe('connecting');
		expect(s.lobby).toEqual([]);
		expect(s.room).toBeNull();
		expect(s.playerId).toBeNull();
		expect(s.lastError).toBeNull();
	});
});

describe('gameStore — connection lifecycle', () => {
	it('transitions to "open" when the socket opens', () => {
		const { store, sock } = setup();
		sock.simulateOpen();
		expect(store.snapshot().connection).toBe('open');
	});

	it('transitions to "closed" on socket close', () => {
		const { store, sock } = setup();
		sock.simulateOpen();
		sock.close();
		expect(store.snapshot().connection).toBe('closed');
	});
});

describe('gameStore — incoming frames', () => {
	it('updates lobby on a lobby frame', () => {
		const { store, sock } = setup();
		sock.simulateOpen();
		sock.simulate({
			type: 'lobby',
			rooms: [
				{
					id: 'r1',
					visibility: 'public',
					language: 'en',
					status: 'waiting',
					playerCount: 1,
					createdAt: 1
				}
			]
		});
		expect(store.snapshot().lobby).toHaveLength(1);
	});

	it('sets the room and playerId on a joined frame', () => {
		const { store, sock } = setup();
		sock.simulateOpen();
		sock.simulate({
			type: 'joined',
			playerId: 'p1',
			room: {
				id: 'r1',
				visibility: 'public',
				language: 'en',
				status: 'waiting',
				players: [{ id: 'p1', name: 'Joe' }],
				round: null,
				createdAt: 1
			}
		});
		const s = store.snapshot();
		expect(s.playerId).toBe('p1');
		expect(s.room?.id).toBe('r1');
	});

	it('updates the room on a room-updated frame', () => {
		const { store, sock } = setup();
		sock.simulateOpen();
		sock.simulate({
			type: 'joined',
			playerId: 'p1',
			room: {
				id: 'r1',
				visibility: 'public',
				language: 'en',
				status: 'waiting',
				players: [{ id: 'p1', name: 'Joe' }],
				round: null,
				createdAt: 1
			}
		});
		sock.simulate({
			type: 'room-updated',
			room: {
				id: 'r1',
				visibility: 'public',
				language: 'en',
				status: 'playing',
				players: [
					{ id: 'p1', name: 'Joe' },
					{ id: 'p2', name: 'Averell' }
				],
				round: {
					word: 'saloon',
					guessedLetters: [],
					wrongAttempts: 0,
					status: 'active',
					activePlayerId: 'p1'
				},
				createdAt: 1
			}
		});
		expect(store.snapshot().room?.status).toBe('playing');
	});

	it('clears the room on left-room and records the id', () => {
		const { store, sock } = setup();
		sock.simulateOpen();
		sock.simulate({
			type: 'joined',
			playerId: 'p1',
			room: {
				id: 'r1',
				visibility: 'public',
				language: 'en',
				status: 'waiting',
				players: [{ id: 'p1', name: 'Joe' }],
				round: null,
				createdAt: 1
			}
		});
		sock.simulate({ type: 'left-room', roomId: 'r1' });
		const s = store.snapshot();
		expect(s.room).toBeNull();
		expect(s.playerId).toBeNull();
	});

	it('records a no-rooms outcome', () => {
		const { store, sock } = setup();
		sock.simulateOpen();
		sock.simulate({ type: 'no-rooms' });
		expect(store.snapshot().lastError).toMatchObject({ code: 'no-rooms' });
	});

	it('records errors', () => {
		const { store, sock } = setup();
		sock.simulateOpen();
		sock.simulate({ type: 'error', code: 'full', message: 'Room unavailable: full' });
		expect(store.snapshot().lastError).toEqual({
			code: 'full',
			message: 'Room unavailable: full'
		});
	});

	it('ignores malformed inbound frames', () => {
		const { store, sock } = setup();
		sock.simulateOpen();
		expect(() => sock.onmessage?.({ data: 'not json' })).not.toThrow();
		expect(() => sock.onmessage?.({ data: JSON.stringify({ type: 'nope' }) })).not.toThrow();
	});
});

describe('gameStore — actions', () => {
	let store: ReturnType<typeof setup>['store'];
	let sock: FakeSocket;

	beforeEach(() => {
		const s = setup();
		store = s.store;
		sock = s.sock;
		sock.simulateOpen();
	});

	it('createRoom sends a create-room frame', () => {
		store.createRoom({ visibility: 'public', language: 'en', playerName: 'Joe' });
		expect(JSON.parse(sock.sent[0])).toMatchObject({ type: 'create-room' });
	});

	it('joinRoom sends a join-room frame', () => {
		store.joinRoom('r1', 'Averell');
		expect(JSON.parse(sock.sent[0])).toMatchObject({
			type: 'join-room',
			roomId: 'r1'
		});
	});

	it('joinRandom sends a join-random frame', () => {
		store.joinRandom('Averell');
		expect(JSON.parse(sock.sent[0])).toMatchObject({ type: 'join-random' });
	});

	it('subscribeRoom sends a subscribe-room frame', () => {
		store.subscribeRoom('r1', 'p1');
		expect(JSON.parse(sock.sent[0])).toMatchObject({ type: 'subscribe-room' });
	});

	it('guess sends a guess frame', () => {
		store.guess('a');
		expect(JSON.parse(sock.sent[0])).toMatchObject({ type: 'guess', letter: 'a' });
	});

	it('rematch sends a rematch frame', () => {
		store.rematch();
		expect(JSON.parse(sock.sent[0])).toMatchObject({ type: 'rematch' });
	});

	it('leave sends a leave frame', () => {
		store.leave();
		expect(JSON.parse(sock.sent[0])).toMatchObject({ type: 'leave' });
	});

	it('queues actions sent before the socket is open', () => {
		const fresh = setup();
		fresh.store.joinRandom('Joe'); // not open yet
		expect(fresh.sock.sent).toHaveLength(0);
		fresh.sock.simulateOpen();
		expect(fresh.sock.sent).toHaveLength(1);
	});

	it('close() disconnects the socket', () => {
		store.close();
		expect(sock.readyState).toBe(3);
	});

	it('notifies subscribers when state changes', () => {
		const listener = vi.fn();
		const unsubscribe = store.subscribe(listener);
		listener.mockClear();
		sock.simulate({ type: 'lobby', rooms: [] });
		expect(listener).toHaveBeenCalled();
		unsubscribe();
		listener.mockClear();
		sock.simulate({ type: 'lobby', rooms: [] });
		expect(listener).not.toHaveBeenCalled();
	});

	it('clearError() resets lastError', () => {
		sock.simulate({ type: 'error', code: 'x', message: 'y' });
		store.clearError();
		expect(store.snapshot().lastError).toBeNull();
	});
});

describe('gameStore — defaults', () => {
	it('uses the global WebSocket when no socketFactory is provided', () => {
		const original = globalThis.WebSocket;
		const calls: string[] = [];
		(globalThis as { WebSocket: unknown }).WebSocket = class {
			readyState = 0;
			url: string;
			constructor(url: string) {
				this.url = url;
				calls.push(url);
			}
			close() {}
			send() {}
			onopen: (() => void) | null = null;
			onmessage: (() => void) | null = null;
			onclose: (() => void) | null = null;
		};
		try {
			createGameStore({ url: 'ws://test/ws' });
			expect(calls).toEqual(['ws://test/ws']);
		} finally {
			(globalThis as { WebSocket: unknown }).WebSocket = original;
		}
	});

	it('derives a ws URL from window.location when no url is given', () => {
		const original = globalThis.WebSocket;
		const seen: string[] = [];
		(globalThis as { WebSocket: unknown }).WebSocket = class {
			readyState = 0;
			constructor(url: string) {
				seen.push(url);
			}
			close() {}
			send() {}
			onopen = null;
			onmessage = null;
			onclose = null;
		};
		const origLoc = globalThis.location;
		// jsdom provides window.location; override protocol+host via defineProperty
		Object.defineProperty(globalThis, 'location', {
			configurable: true,
			value: { protocol: 'https:', host: 'example.test' }
		});
		try {
			createGameStore({});
			expect(seen[0]).toBe('wss://example.test/ws');
		} finally {
			Object.defineProperty(globalThis, 'location', {
				configurable: true,
				value: origLoc
			});
			(globalThis as { WebSocket: unknown }).WebSocket = original;
		}
	});
});
