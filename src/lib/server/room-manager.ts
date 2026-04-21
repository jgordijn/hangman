import {
	MAX_PLAYERS_PER_ROOM,
	RoomSchema,
	type Language,
	type Player,
	type Room,
	type RoomSummary,
	type Visibility
} from '$lib/shared/models';

/**
 * In-memory manager for all active rooms.
 *
 * Owns the authoritative room state for a single server process (the
 * design explicitly keeps the first implementation stateless across
 * restarts). The manager is transport-agnostic: it exposes plain methods
 * and emits events so the WebSocket layer can be a thin adapter.
 */

export type RoomUnavailableReason = 'not-found' | 'full' | 'finished';

/** Thrown when a requested room cannot be joined or looked up. */
export class RoomUnavailableError extends Error {
	readonly reason: RoomUnavailableReason;
	constructor(reason: RoomUnavailableReason) {
		super(`Room unavailable: ${reason}`);
		this.name = 'RoomUnavailableError';
		this.reason = reason;
	}
}

export interface RoomManagerDeps {
	now(): number;
	nextRoomId(): string;
	nextPlayerId(): string;
	/**
	 * Selects one element from a non-empty array. Exposed so tests can
	 * supply a deterministic picker instead of `Math.random`.
	 */
	pickRandom<T>(items: readonly T[]): T;
}

export interface CreateRoomInput {
	visibility: Visibility;
	language: Language;
	hostName: string;
}

export interface JoinRoomInput {
	playerName: string;
}

export interface JoinResult {
	room: Room;
	playerId: string;
}

type RoomManagerEvents = {
	'room-updated': (room: Room) => void;
	'room-deleted': (roomId: string) => void;
};
type EventName = keyof RoomManagerEvents;
type EventListener<E extends EventName> = RoomManagerEvents[E];

const defaultDeps: RoomManagerDeps = {
	now: () => Date.now(),
	nextRoomId: () => cryptoRandomId(),
	nextPlayerId: () => cryptoRandomId(),
	pickRandom: (items) => items[Math.floor(Math.random() * items.length)]
};

function cryptoRandomId(): string {
	// Short, URL-friendly ids so direct room links stay tidy.
	const raw = crypto.randomUUID();
	return raw.replace(/-/g, '').slice(0, 10);
}

export class RoomManager {
	private readonly rooms = new Map<string, Room>();
	private readonly listeners: {
		[E in EventName]: Set<EventListener<E>>;
	} = {
		'room-updated': new Set(),
		'room-deleted': new Set()
	};
	private readonly deps: RoomManagerDeps;

	constructor(deps: Partial<RoomManagerDeps> = {}) {
		this.deps = { ...defaultDeps, ...deps };
	}

	// ---- lifecycle -----------------------------------------------------

	createRoom(input: CreateRoomInput): JoinResult {
		const hostName = input.hostName.trim();
		if (hostName.length === 0) {
			throw new Error('Host name must not be empty');
		}
		const playerId = this.deps.nextPlayerId();
		const host: Player = { id: playerId, name: hostName };
		const room: Room = {
			id: this.deps.nextRoomId(),
			visibility: input.visibility,
			language: input.language,
			status: 'waiting',
			players: [host],
			round: null,
			createdAt: this.deps.now()
		};
		RoomSchema.parse(room); // belt-and-braces invariant check
		this.rooms.set(room.id, room);
		this.emit('room-updated', room);
		return { room, playerId };
	}

	joinRoom(roomId: string, input: JoinRoomInput): JoinResult {
		const playerName = input.playerName.trim();
		if (playerName.length === 0) {
			throw new Error('Player name must not be empty');
		}
		const existing = this.rooms.get(roomId);
		if (!existing) throw new RoomUnavailableError('not-found');
		if (existing.status === 'finished') throw new RoomUnavailableError('finished');
		if (existing.players.length >= MAX_PLAYERS_PER_ROOM) {
			throw new RoomUnavailableError('full');
		}
		const playerId = this.deps.nextPlayerId();
		const updated: Room = {
			...existing,
			players: [...existing.players, { id: playerId, name: playerName }],
			// With MAX_PLAYERS_PER_ROOM === 2 and the full-check above, a successful
			// join always takes the room to its starting (playing) state.
			status: 'playing'
		};
		this.rooms.set(roomId, updated);
		this.emit('room-updated', updated);
		return { room: updated, playerId };
	}

	leaveRoom(roomId: string, playerId: string): Room | null {
		const existing = this.rooms.get(roomId);
		if (!existing) throw new RoomUnavailableError('not-found');
		if (!existing.players.some((p) => p.id === playerId)) {
			throw new Error(`Unknown player ${playerId} in room ${roomId}`);
		}
		const remaining = existing.players.filter((p) => p.id !== playerId);
		if (remaining.length === 0) {
			this.rooms.delete(roomId);
			this.emit('room-deleted', roomId);
			return null;
		}
		const updated: Room = {
			...existing,
			players: remaining,
			// Going below the full count returns the room to waiting (unless finished).
			status: existing.status === 'finished' ? 'finished' : 'waiting'
		};
		this.rooms.set(roomId, updated);
		this.emit('room-updated', updated);
		return updated;
	}

	markFinished(roomId: string): Room {
		const existing = this.rooms.get(roomId);
		if (!existing) throw new RoomUnavailableError('not-found');
		const updated: Room = { ...existing, status: 'finished' };
		this.rooms.set(roomId, updated);
		this.emit('room-updated', updated);
		return updated;
	}

	/** Replace a room's state (used by the game engine for round updates). */
	updateRoom(room: Room): Room {
		RoomSchema.parse(room);
		if (!this.rooms.has(room.id)) throw new RoomUnavailableError('not-found');
		this.rooms.set(room.id, room);
		this.emit('room-updated', room);
		return room;
	}

	getRoom(roomId: string): Room | undefined {
		return this.rooms.get(roomId);
	}

	// ---- discovery -----------------------------------------------------

	listPublicWaitingRooms(): RoomSummary[] {
		const summaries: RoomSummary[] = [];
		for (const room of this.rooms.values()) {
			if (this.isEligibleForDiscovery(room)) {
				summaries.push(toSummary(room));
			}
		}
		return summaries;
	}

	joinRandomRoom(input: JoinRoomInput): JoinResult | null {
		const candidates: Room[] = [];
		for (const room of this.rooms.values()) {
			if (this.isEligibleForDiscovery(room)) candidates.push(room);
		}
		if (candidates.length === 0) return null;
		const chosen = this.deps.pickRandom(candidates);
		return this.joinRoom(chosen.id, input);
	}

	private isEligibleForDiscovery(room: Room): boolean {
		return (
			room.visibility === 'public' &&
			room.status === 'waiting' &&
			room.players.length < MAX_PLAYERS_PER_ROOM
		);
	}

	// ---- events --------------------------------------------------------

	on<E extends EventName>(event: E, listener: EventListener<E>): void {
		this.listeners[event].add(listener);
	}

	off<E extends EventName>(event: E, listener: EventListener<E>): void {
		this.listeners[event].delete(listener);
	}

	private emit<E extends EventName>(event: E, ...args: Parameters<EventListener<E>>): void {
		for (const listener of this.listeners[event]) {
			// Listeners are invoked synchronously; any throw propagates to the caller.
			(listener as (...a: unknown[]) => void)(...args);
		}
	}
}

function toSummary(room: Room): RoomSummary {
	return {
		id: room.id,
		visibility: room.visibility,
		language: room.language,
		status: room.status,
		playerCount: room.players.length,
		createdAt: room.createdAt
	};
}
