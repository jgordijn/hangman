import type {
	IncomingMessage,
	OutgoingMessage
} from '$lib/shared/messages';
import { OutgoingMessageSchema } from '$lib/shared/messages';
import type { Language, Room, RoomSummary, Visibility } from '$lib/shared/models';

/**
 * Framework-agnostic client-side store for the Hangman Saloon.
 *
 * Wraps a WebSocket, tracks connection + lobby + current-room state, and
 * exposes imperative actions. A lightweight subscriber model means this
 * works with Svelte stores (via `subscribe`) without pulling a framework
 * dependency into the unit tests.
 */

export interface GameState {
	connection: 'connecting' | 'open' | 'closed';
	lobby: RoomSummary[];
	room: Room | null;
	playerId: string | null;
	lastError: { code: string; message: string } | null;
}

type SocketLike = {
	readyState: number;
	onopen: (() => void) | null;
	onmessage: ((ev: { data: string }) => void) | null;
	onclose: (() => void) | null;
	send(data: string): void;
	close(): void;
};

export interface GameStoreOptions {
	url?: string;
	socketFactory?: (url: string) => SocketLike;
}

export interface GameStore {
	snapshot(): GameState;
	subscribe(listener: (s: GameState) => void): () => void;
	createRoom(input: { visibility: Visibility; language: Language; playerName: string }): void;
	joinRoom(roomId: string, playerName: string): void;
	joinRandom(playerName: string): void;
	subscribeRoom(roomId: string, playerId: string): void;
	guess(letter: string): void;
	rematch(): void;
	leave(): void;
	clearError(): void;
	close(): void;
}

export function createGameStore(options: GameStoreOptions = {}): GameStore {
	const url = options.url ?? deriveDefaultUrl();
	const socketFactory =
		options.socketFactory ??
		((u: string) =>
			new (globalThis as unknown as { WebSocket: new (u: string) => SocketLike }).WebSocket(u));

	let state: GameState = {
		connection: 'connecting',
		lobby: [],
		room: null,
		playerId: null,
		lastError: null
	};
	const listeners = new Set<(s: GameState) => void>();
	const sendQueue: IncomingMessage[] = [];

	const socket = socketFactory(url);
	socket.onopen = () => {
		mutate((s) => ({ ...s, connection: 'open' }));
		for (const queued of sendQueue.splice(0)) {
			socket.send(JSON.stringify(queued));
		}
	};
	socket.onclose = () => {
		mutate((s) => ({ ...s, connection: 'closed' }));
	};
	socket.onmessage = (ev) => {
		let parsedRaw: unknown;
		try {
			parsedRaw = JSON.parse(ev.data);
		} catch {
			return;
		}
		const parsed = OutgoingMessageSchema.safeParse(parsedRaw);
		if (!parsed.success) return;
		handleFrame(parsed.data);
	};

	function mutate(update: (s: GameState) => GameState) {
		state = update(state);
		for (const listener of listeners) listener(state);
	}

	function handleFrame(frame: OutgoingMessage): void {
		switch (frame.type) {
			case 'lobby':
				mutate((s) => ({ ...s, lobby: frame.rooms }));
				return;
			case 'joined':
				mutate((s) => ({ ...s, room: frame.room, playerId: frame.playerId }));
				return;
			case 'room-updated':
				mutate((s) => ({ ...s, room: frame.room }));
				return;
			case 'left-room':
				mutate((s) => ({ ...s, room: null, playerId: null }));
				return;
			case 'no-rooms':
				mutate((s) => ({
					...s,
					lastError: { code: 'no-rooms', message: 'No public rooms available' }
				}));
				return;
			case 'error':
				mutate((s) => ({
					...s,
					lastError: { code: frame.code, message: frame.message }
				}));
				return;
		}
	}

	function enqueue(msg: IncomingMessage): void {
		if (socket.readyState === 1) {
			socket.send(JSON.stringify(msg));
		} else {
			sendQueue.push(msg);
		}
	}

	return {
		snapshot: () => state,
		subscribe(listener) {
			listeners.add(listener);
			return () => listeners.delete(listener);
		},
		createRoom({ visibility, language, playerName }) {
			enqueue({ type: 'create-room', visibility, language, playerName });
		},
		joinRoom(roomId, playerName) {
			enqueue({ type: 'join-room', roomId, playerName });
		},
		joinRandom(playerName) {
			enqueue({ type: 'join-random', playerName });
		},
		subscribeRoom(roomId, playerId) {
			enqueue({ type: 'subscribe-room', roomId, playerId });
		},
		guess(letter) {
			enqueue({ type: 'guess', letter });
		},
		rematch() {
			enqueue({ type: 'rematch' });
		},
		leave() {
			enqueue({ type: 'leave' });
		},
		clearError() {
			mutate((s) => ({ ...s, lastError: null }));
		},
		close() {
			socket.close();
		}
	};
}

function deriveDefaultUrl(): string {
	const loc = (globalThis as { location?: { protocol: string; host: string } }).location;
	/* c8 ignore next 3 */
	if (!loc) {
		return 'ws://localhost:3000/ws';
	}
	const scheme = loc.protocol === 'https:' ? 'wss:' : 'ws:';
	return `${scheme}//${loc.host}/ws`;
}
