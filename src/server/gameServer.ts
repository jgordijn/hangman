import { roomUrl } from './config.js';
import { RoomError, RoomStore } from './roomStore.js';
import type { Player, Room } from '../shared/models.js';
import {
  parseClientMessage,
  type ClientMessage,
  type ServerMessage,
} from '../shared/protocol.js';

/** A single client transport (a WebSocket in production, a fake in tests). */
export interface ClientConnection {
  /** Stable id; doubles as the player id for the connection. */
  readonly id: string;
  send(message: ServerMessage): void;
}

interface ConnectionState {
  conn: ClientConnection;
  roomId: string | null;
  name: string;
}

export interface GameServerOptions {
  store?: RoomStore;
  baseUrl?: string;
  defaultName?: string;
}

/**
 * Transport-agnostic coordinator that turns client messages into authoritative
 * room actions and pushes synchronized updates back to the right connections.
 * Both players in a room always receive the same server-owned room view.
 */
export class GameServer {
  private readonly store: RoomStore;
  private readonly baseUrl: string;
  private readonly defaultName: string;
  private readonly connections = new Map<string, ConnectionState>();

  constructor(options: GameServerOptions = {}) {
    this.store = options.store ?? new RoomStore();
    this.baseUrl = options.baseUrl ?? 'http://localhost:3000';
    this.defaultName = options.defaultName ?? 'Stranger';
  }

  /** Registers a new connection and sends it the welcome + current lobby. */
  connect(conn: ClientConnection): void {
    this.connections.set(conn.id, { conn, roomId: null, name: this.defaultName });
    conn.send({ type: 'welcome', playerId: conn.id });
    this.sendLobby(conn);
  }

  /** Removes a connection, leaving any room it was in. */
  disconnect(connId: string): void {
    const state = this.connections.get(connId);
    if (!state) {
      return;
    }
    if (state.roomId !== null) {
      this.performLeave(state, state.roomId);
    }
    this.connections.delete(connId);
  }

  /** Parses and handles a raw inbound message from a connection. */
  handleRaw(connId: string, raw: string): void {
    const state = this.connections.get(connId);
    if (!state) {
      return;
    }
    const message = parseClientMessage(raw);
    if (!message) {
      state.conn.send({
        type: 'error',
        code: 'bad-message',
        message: 'Message could not be understood',
      });
      return;
    }
    this.handle(state, message);
  }

  private handle(state: ConnectionState, message: ClientMessage): void {
    try {
      this.dispatch(state, message);
    } catch (err) {
      const code = err instanceof RoomError ? err.code : 'internal-error';
      const text =
        err instanceof Error ? err.message : 'Unexpected server error';
      state.conn.send({ type: 'error', code, message: text });
    }
  }

  private dispatch(state: ConnectionState, message: ClientMessage): void {
    switch (message.type) {
      case 'list-rooms':
        return this.sendLobby(state.conn);
      case 'create-room':
        return this.onCreateRoom(state, message);
      case 'join-room':
        return this.onJoin(state, () =>
          this.store.joinRoom(message.roomId, this.playerOf(state, message.name)),
        );
      case 'join-random':
        return this.onJoin(state, () =>
          this.store.joinRandom(this.playerOf(state, message.name)),
        );
      case 'guess':
        return this.onRoomAction(state, (roomId) => {
          this.store.guess(roomId, state.conn.id, message.letter);
        });
      case 'rematch':
        return this.onRoomAction(state, (roomId) => {
          this.store.rematch(roomId, state.conn.id);
        });
      case 'leave-room':
        return this.onRoomAction(state, (roomId) => {
          this.performLeave(state, roomId);
        });
    }
  }

  private playerOf(state: ConnectionState, name: string | undefined): Player {
    if (name !== undefined) {
      state.name = name;
    }
    return { id: state.conn.id, name: state.name };
  }

  private requireNotInRoom(state: ConnectionState): void {
    if (state.roomId !== null) {
      throw new RoomError('already-in-room', 'You are already in a room');
    }
  }

  private onCreateRoom(
    state: ConnectionState,
    message: Extract<ClientMessage, { type: 'create-room' }>,
  ): void {
    this.requireNotInRoom(state);
    const room = this.store.createRoom({
      host: this.playerOf(state, message.name),
      visibility: message.visibility,
      language: message.language,
    });
    state.roomId = room.id;
    this.sendRoom(state.conn, room);
    this.broadcastLobby();
  }

  private onJoin(state: ConnectionState, join: () => Room): void {
    this.requireNotInRoom(state);
    const room = join();
    state.roomId = room.id;
    this.broadcastRoom(room);
    this.broadcastLobby();
  }

  private onRoomAction(
    state: ConnectionState,
    action: (roomId: string) => void,
  ): void {
    if (state.roomId === null) {
      throw new RoomError('not-in-room', 'You are not in a room');
    }
    const roomId = state.roomId;
    action(roomId);
    // `leave-room` already handled its own notifications and cleared roomId.
    if (state.roomId === roomId) {
      this.broadcastRoom(this.store.getRoom(roomId)!);
    }
  }

  private performLeave(state: ConnectionState, roomId: string): void {
    const room = this.store.leaveRoom(roomId, state.conn.id);
    state.roomId = null;
    state.conn.send({ type: 'left' });
    if (room !== null) {
      this.broadcastRoom(room);
    }
    this.broadcastLobby();
  }

  private sendLobby(conn: ClientConnection): void {
    conn.send({ type: 'lobby', rooms: this.store.listPublicWaitingRooms() });
  }

  private sendRoom(conn: ClientConnection, room: Room): void {
    conn.send({
      type: 'room',
      room: this.store.toRoomView(room),
      roomUrl: roomUrl(this.baseUrl, room.id),
    });
  }

  private broadcastRoom(room: Room): void {
    for (const state of this.connections.values()) {
      if (state.roomId === room.id) {
        this.sendRoom(state.conn, room);
      }
    }
  }

  private broadcastLobby(): void {
    for (const state of this.connections.values()) {
      if (state.roomId === null) {
        this.sendLobby(state.conn);
      }
    }
  }
}
