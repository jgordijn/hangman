import type { ClientMessage, ServerMessage } from "../shared/protocol.js";
import type { RoomManager } from "./roomManager.js";

export interface ClientConnection {
  id: string;
  send(message: ServerMessage): void;
}

type ErrorCode =
  | "not-found"
  | "room-unavailable"
  | "no-rooms"
  | "no-round"
  | "rejected"
  | "not-finished"
  | "no-room";

const ERROR_MESSAGES: Record<ErrorCode, string> = {
  "not-found": "That room could not be found.",
  "room-unavailable": "That room is no longer available to join.",
  "no-rooms": "No public rooms are available right now.",
  "no-round": "There is no active round in this room.",
  "rejected": "That guess was not accepted.",
  "not-finished": "You can only rematch after a round ends.",
  "no-room": "You are not currently in a room.",
};

/**
 * Coordinates connections, room membership, and broadcasts. The hub is the
 * server-authoritative layer that pushes shared room and lobby state to
 * connected players in real time.
 */
export class GameHub {
  private readonly connections = new Map<string, ClientConnection>();
  private readonly playerRoom = new Map<string, string>();

  constructor(private readonly manager: RoomManager) {}

  connect(connection: ClientConnection): void {
    this.connections.set(connection.id, connection);
    this.sendLobby(connection);
  }

  disconnect(connectionId: string): void {
    const connection = this.connections.get(connectionId);
    if (!connection) {
      return;
    }
    this.connections.delete(connectionId);
    const roomId = this.playerRoom.get(connectionId);
    if (roomId) {
      this.playerRoom.delete(connectionId);
      this.manager.leaveRoom(roomId, connectionId);
      this.broadcastRoom(roomId);
      this.broadcastLobby();
    }
  }

  handle(connectionId: string, message: ClientMessage): void {
    const connection = this.connections.get(connectionId);
    if (!connection) {
      return;
    }
    switch (message.type) {
      case "lobby":
        this.sendLobby(connection);
        return;
      case "create":
        this.onCreate(connection, message);
        return;
      case "join":
        this.onJoin(connection, message.roomId, message.name);
        return;
      case "joinRandom":
        this.onJoinRandom(connection, message.name);
        return;
      case "guess":
        this.onGuess(connection, message.letter);
        return;
      case "rematch":
        this.onRematch(connection);
        return;
      case "leave":
        this.onLeave(connection);
        return;
    }
  }

  private onCreate(
    connection: ClientConnection,
    message: Extract<ClientMessage, { type: "create" }>,
  ): void {
    const room = this.manager.createRoom({
      visibility: message.visibility,
      language: message.language,
      hostId: connection.id,
      hostName: message.name,
    });
    this.playerRoom.set(connection.id, room.id);
    this.broadcastRoom(room.id);
    this.broadcastLobby();
  }

  private onJoin(connection: ClientConnection, roomId: string, name: string): void {
    const result = this.manager.joinRoom(roomId, connection.id, name);
    if (!result.ok) {
      this.sendError(connection, result.error);
      return;
    }
    this.playerRoom.set(connection.id, result.room.id);
    this.broadcastRoom(result.room.id);
    this.broadcastLobby();
  }

  private onJoinRandom(connection: ClientConnection, name: string): void {
    const result = this.manager.joinRandom(connection.id, name);
    if (!result.ok) {
      this.sendError(connection, result.error);
      return;
    }
    this.playerRoom.set(connection.id, result.room.id);
    this.broadcastRoom(result.room.id);
    this.broadcastLobby();
  }

  private onGuess(connection: ClientConnection, letter: string): void {
    const roomId = this.playerRoom.get(connection.id);
    if (!roomId) {
      this.sendError(connection, "no-room");
      return;
    }
    const result = this.manager.guess(roomId, connection.id, letter);
    if (!result.ok) {
      this.sendError(connection, result.error);
      return;
    }
    this.broadcastRoom(roomId);
  }

  private onRematch(connection: ClientConnection): void {
    const roomId = this.playerRoom.get(connection.id);
    if (!roomId) {
      this.sendError(connection, "no-room");
      return;
    }
    const result = this.manager.rematch(roomId);
    if (!result.ok) {
      this.sendError(connection, result.error);
      return;
    }
    this.broadcastRoom(roomId);
  }

  private onLeave(connection: ClientConnection): void {
    const roomId = this.playerRoom.get(connection.id);
    if (roomId) {
      this.playerRoom.delete(connection.id);
      this.manager.leaveRoom(roomId, connection.id);
      this.broadcastRoom(roomId);
      this.broadcastLobby();
    }
    connection.send({ type: "left" });
    this.sendLobby(connection);
  }

  private broadcastRoom(roomId: string): void {
    const room = this.manager.getRoom(roomId);
    if (!room) {
      return;
    }
    const view = this.manager.toView(room);
    for (const player of room.players) {
      // Invariant: every player currently in a room has a live connection.
      const connection = this.connections.get(player.id)!;
      connection.send({ type: "room", room: view, you: player.id });
    }
  }

  private broadcastLobby(): void {
    for (const connection of this.connections.values()) {
      if (!this.playerRoom.has(connection.id)) {
        this.sendLobby(connection);
      }
    }
  }

  private sendLobby(connection: ClientConnection): void {
    connection.send({ type: "lobby", rooms: this.manager.listPublicRooms() });
  }

  private sendError(connection: ClientConnection, code: ErrorCode): void {
    connection.send({ type: "error", code, message: ERROR_MESSAGES[code] });
  }
}
