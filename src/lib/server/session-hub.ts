import type { Room } from '$lib/shared/models';
import {
	IncomingMessageSchema,
	type IncomingMessage,
	type OutgoingMessage
} from '$lib/shared/messages';
import { GameEngine } from './game-engine';
import { RoomManager, RoomUnavailableError } from './room-manager';

export type { OutgoingMessage } from '$lib/shared/messages';

type Sender = (msg: OutgoingMessage) => void;

/**
 * Per-connection session state. A `Session` tracks which room (if any)
 * the client is subscribed to and forwards relevant updates.
 */
export interface Session {
	handle(msg: IncomingMessage): void;
	disconnect(): void;
}

/**
 * Central broker that multiplexes the shared `RoomManager` / `GameEngine`
 * across many client sessions. Transport-agnostic: the WebSocket adapter
 * passes the connection's `send` function in, and pushes incoming frames
 * through `session.handle`.
 */
export class SessionHub {
	private readonly sessions = new Set<SessionState>();

	constructor(
		private readonly rooms: RoomManager,
		private readonly engine: GameEngine
	) {
		this.rooms.on('room-updated', (room) => this.onRoomUpdated(room));
		this.rooms.on('room-deleted', (roomId) => this.onRoomDeleted(roomId));
	}

	connect(send: Sender): Session {
		const state = new SessionState(this, send);
		this.sessions.add(state);
		state.send({ type: 'lobby', rooms: this.rooms.listPublicWaitingRooms() });
		return state;
	}

	internalRemove(state: SessionState): void {
		this.sessions.delete(state);
	}

	internalRooms(): RoomManager {
		return this.rooms;
	}

	internalEngine(): GameEngine {
		return this.engine;
	}

	broadcastLobby(): void {
		const lobby = this.rooms.listPublicWaitingRooms();
		for (const session of this.sessions) {
			session.send({ type: 'lobby', rooms: lobby });
		}
	}

	private onRoomUpdated(room: Room): void {
		// Push to every session subscribed to this room, and refresh
		// the lobby for everyone else (occupancy or status may have changed).
		for (const session of this.sessions) {
			if (session.subscribedRoomId === room.id) {
				session.send({ type: 'room-updated', room });
			}
		}
		this.broadcastLobby();
	}

	private onRoomDeleted(roomId: string): void {
		for (const session of this.sessions) {
			if (session.subscribedRoomId === roomId) {
				session.send({ type: 'left-room', roomId });
				session.clearSubscription();
			}
		}
		this.broadcastLobby();
	}
}

class SessionState implements Session {
	subscribedRoomId: string | null = null;
	private playerId: string | null = null;

	constructor(
		private readonly hub: SessionHub,
		readonly send: Sender
	) {}

	clearSubscription(): void {
		this.subscribedRoomId = null;
		this.playerId = null;
	}

	handle(raw: IncomingMessage): void {
		const parsed = IncomingMessageSchema.safeParse(raw);
		if (!parsed.success) {
			this.sendError('bad-message', parsed.error.message);
			return;
		}
		const msg = parsed.data;
		try {
			switch (msg.type) {
				case 'create-room':
					return this.handleCreate(msg);
				case 'join-room':
					return this.handleJoin(msg.roomId, msg.playerName);
				case 'join-random':
					return this.handleJoinRandom(msg.playerName);
				case 'subscribe-room':
					return this.handleSubscribe(msg.roomId, msg.playerId);
				case 'guess':
					return this.handleGuess(msg.letter);
				case 'rematch':
					return this.handleRematch();
				case 'leave':
					return this.handleLeave();
			}
		} catch (err) {
			this.sendError(errorCode(err), errorMessage(err));
		}
	}

	disconnect(): void {
		if (this.subscribedRoomId && this.playerId) {
			const rooms = this.hub.internalRooms();
			try {
				rooms.leaveRoom(this.subscribedRoomId, this.playerId);
			} catch {
				// Room may have already been cleaned up; silent.
			}
		}
		this.clearSubscription();
		this.hub.internalRemove(this);
	}

	private handleCreate(msg: Extract<IncomingMessage, { type: 'create-room' }>): void {
		const rooms = this.hub.internalRooms();
		const { room, playerId } = rooms.createRoom({
			visibility: msg.visibility,
			language: msg.language,
			hostName: msg.playerName
		});
		this.subscribedRoomId = room.id;
		this.playerId = playerId;
		this.send({ type: 'joined', room, playerId });
	}

	private handleJoin(roomId: string, playerName: string): void {
		const rooms = this.hub.internalRooms();
		const engine = this.hub.internalEngine();
		const { room: joined, playerId } = rooms.joinRoom(roomId, { playerName });
		this.subscribedRoomId = joined.id;
		this.playerId = playerId;
		// If the room is now full and has no round yet, start one.
		let finalRoom = joined;
		if (joined.status === 'playing' && !joined.round) {
			finalRoom = rooms.updateRoom(engine.startRound(joined));
		}
		this.send({ type: 'joined', room: finalRoom, playerId });
	}

	private handleJoinRandom(playerName: string): void {
		const rooms = this.hub.internalRooms();
		const engine = this.hub.internalEngine();
		const result = rooms.joinRandomRoom({ playerName });
		if (!result) {
			this.send({ type: 'no-rooms' });
			return;
		}
		this.subscribedRoomId = result.room.id;
		this.playerId = result.playerId;
		let finalRoom = result.room;
		if (finalRoom.status === 'playing' && !finalRoom.round) {
			finalRoom = rooms.updateRoom(engine.startRound(finalRoom));
		}
		this.send({ type: 'joined', room: finalRoom, playerId: result.playerId });
	}

	private handleSubscribe(roomId: string, playerId: string): void {
		const rooms = this.hub.internalRooms();
		const room = rooms.getRoom(roomId);
		if (!room) {
			this.sendError('not-found', `Room ${roomId} not found`);
			return;
		}
		if (!room.players.some((p) => p.id === playerId)) {
			this.sendError('forbidden', 'Player is not in this room');
			return;
		}
		this.subscribedRoomId = roomId;
		this.playerId = playerId;
		this.send({ type: 'room-updated', room });
	}

	private handleGuess(letter: string): void {
		if (!this.subscribedRoomId || !this.playerId) {
			this.sendError('no-active-room', 'No active room');
			return;
		}
		const rooms = this.hub.internalRooms();
		const engine = this.hub.internalEngine();
		const current = rooms.getRoom(this.subscribedRoomId);
		if (!current) {
			this.sendError('not-found', 'Room has been removed');
			return;
		}
		try {
			const next = engine.guess(current, { playerId: this.playerId, letter });
			rooms.updateRoom(next);
		} catch (err) {
			this.sendError('invalid-guess', errorMessage(err));
		}
	}

	private handleRematch(): void {
		if (!this.subscribedRoomId) {
			this.sendError('no-active-room', 'No active room');
			return;
		}
		const rooms = this.hub.internalRooms();
		const engine = this.hub.internalEngine();
		const current = rooms.getRoom(this.subscribedRoomId);
		if (!current) {
			this.sendError('not-found', 'Room has been removed');
			return;
		}
		const next = engine.startRound(current);
		rooms.updateRoom(next);
	}

	private handleLeave(): void {
		if (!this.subscribedRoomId || !this.playerId) {
			this.sendError('no-active-room', 'No active room');
			return;
		}
		const rooms = this.hub.internalRooms();
		const roomId = this.subscribedRoomId;
		const playerId = this.playerId;
		this.clearSubscription();
		rooms.leaveRoom(roomId, playerId);
		// onRoomDeleted or onRoomUpdated will fire; for the leaver we
		// explicitly send left-room because they no longer match the
		// subscribed id (cleared above).
		this.send({ type: 'left-room', roomId });
	}

	private sendError(code: string, message: string): void {
		this.send({ type: 'error', code, message });
	}
}

function errorMessage(err: unknown): string {
	return err instanceof Error ? err.message : String(err);
}

function errorCode(err: unknown): string {
	if (err instanceof RoomUnavailableError) return err.reason;
	return 'error';
}
