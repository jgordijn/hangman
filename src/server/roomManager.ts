import type { Language, LobbyRoom, Player, Room, RoomVisibility } from "../shared/models.js";
import { processGuess, startRound, type GuessEvent } from "./game.js";

interface RoomManagerOptions {
  baseUrl: string;
  now?: () => number;
  random?: () => number;
}

interface CreateRoomInput {
  visibility: RoomVisibility;
  language: Language;
  playerName: string;
}

interface JoinResult {
  room: Room;
  player: Player;
}

export class RoomManager {
  private readonly rooms = new Map<string, Room>();
  private readonly now: () => number;
  private readonly random: () => number;
  private nextRoomNumber = 1;
  private nextPlayerNumber = 1;

  constructor(private readonly options: RoomManagerOptions) {
    this.now = options.now ?? Date.now;
    this.random = options.random ?? Math.random;
  }

  createRoom(input: CreateRoomInput): Room {
    const id = `room-${this.nextRoomNumber++}`;
    const player = this.createPlayer(input.playerName);
    const room: Room = {
      id,
      label: `Table ${id.split("-")[1]}`,
      visibility: input.visibility,
      language: input.language,
      status: "waiting",
      players: [player],
      createdAt: this.now(),
      shareUrl: `${this.options.baseUrl.replace(/\/$/, "")}/room/${id}`,
      round: null
    };
    this.rooms.set(id, room);
    return room;
  }

  getRoom(roomId: string): Room | null {
    return this.rooms.get(roomId) ?? null;
  }

  listLobby(): LobbyRoom[] {
    return Array.from(this.rooms.values()).filter(isJoinablePublic).map((room) => ({
      id: room.id,
      label: room.label,
      language: room.language,
      players: room.players.length,
      capacity: 2,
      shareUrl: room.shareUrl
    }));
  }

  joinRoom(roomId: string, playerName: string): JoinResult {
    const room = this.rooms.get(roomId);
    if (!room || room.players.length >= 2 || room.status !== "waiting") {
      throw new Error("Room is unavailable for joining");
    }
    const player = this.createPlayer(playerName);
    const players = [...room.players, player];
    const updated: Room = {
      ...room,
      players,
      status: "playing",
      round: startRound(room.language, player.id, this.random)
    };
    this.rooms.set(roomId, updated);
    return { room: updated, player };
  }

  joinRandom(playerName: string): JoinResult | null {
    const room = Array.from(this.rooms.values()).find(isJoinablePublic);
    return room ? this.joinRoom(room.id, playerName) : null;
  }

  guess(roomId: string, playerId: string, guess: string): { room: Room; event: GuessEvent; message: string } {
    const room = this.requireRoom(roomId);
    if (!room.round) {
      return { room, event: "inactive", message: "The round has not started yet." };
    }
    const result = processGuess(
      room.round,
      room.players.map((player) => player.id),
      playerId,
      guess
    );
    const status: Room["status"] = result.round.status === "playing" ? "playing" : "finished";
    const updated = { ...room, status, round: result.round };
    this.rooms.set(roomId, updated);
    return { room: updated, event: result.event, message: result.message };
  }

  rematch(roomId: string): Room {
    const room = this.requireRoom(roomId);
    if (room.players.length !== 2) {
      throw new Error("A rematch needs two players");
    }
    const updated: Room = {
      ...room,
      status: "playing",
      round: startRound(room.language, room.players[0].id, this.random)
    };
    this.rooms.set(roomId, updated);
    return updated;
  }

  leaveRoom(roomId: string, playerId: string): Room | null {
    const room = this.requireRoom(roomId);
    const players = room.players.filter((player) => player.id !== playerId);
    if (players.length === 0) {
      this.rooms.delete(roomId);
      return null;
    }
    const updated: Room = {
      ...room,
      players,
      status: "waiting",
      round: null
    };
    this.rooms.set(roomId, updated);
    return updated;
  }

  private requireRoom(roomId: string): Room {
    const room = this.rooms.get(roomId);
    if (!room) {
      throw new Error("Room not found");
    }
    return room;
  }

  private createPlayer(name: string): Player {
    return {
      id: `player-${this.nextPlayerNumber++}`,
      name: name.trim() || "Stranger"
    };
  }
}

function isJoinablePublic(room: Room): boolean {
  return room.visibility === "public" && room.status === "waiting" && room.players.length < 2;
}
