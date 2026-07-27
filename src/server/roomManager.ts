import {
  maskWord,
  type Language,
  type LobbyRoom,
  type Player,
  type Room,
  type RoomView,
  type Visibility,
  MAX_WRONG_ATTEMPTS,
} from "../shared/models.js";
import { roomUrl } from "./config.js";
import { applyGuess, createRound } from "./game.js";
import { pickWord } from "./words.js";

export interface RoomManagerOptions {
  baseUrl: string;
  generateId?: () => string;
  random?: () => number;
}

export interface CreateRoomInput {
  visibility: Visibility;
  language: Language;
  hostId: string;
  hostName: string;
}

export type JoinError = "not-found" | "room-unavailable" | "no-rooms";
export type GuessError = "not-found" | "no-round" | "rejected";
export type RematchError = "not-found" | "not-finished";

export type RoomResult<E extends string> =
  | { ok: true; room: Room }
  | { ok: false; error: E };

const MAX_PLAYERS = 2;

/** In-memory authority over room lifecycle and gameplay state. */
export class RoomManager {
  private readonly rooms = new Map<string, Room>();
  private readonly baseUrl: string;
  private readonly generateId: () => string;
  private readonly random: () => number;

  constructor(options: RoomManagerOptions) {
    this.baseUrl = options.baseUrl;
    this.generateId = options.generateId ?? defaultId;
    this.random = options.random ?? Math.random;
  }

  createRoom(input: CreateRoomInput): Room {
    const room: Room = {
      id: this.generateId(),
      visibility: input.visibility,
      language: input.language,
      status: "waiting",
      players: [player(input.hostId, input.hostName)],
      round: null,
      createdAt: Date.now(),
    };
    this.rooms.set(room.id, room);
    return room;
  }

  getRoom(roomId: string): Room | undefined {
    return this.rooms.get(roomId);
  }

  listPublicRooms(): LobbyRoom[] {
    const lobby: LobbyRoom[] = [];
    for (const room of this.rooms.values()) {
      if (room.visibility === "public" && this.isJoinable(room)) {
        lobby.push({
          id: room.id,
          language: room.language,
          playerCount: room.players.length,
          url: roomUrl(this.baseUrl, room.id),
        });
      }
    }
    return lobby;
  }

  joinRoom(roomId: string, playerId: string, name: string): RoomResult<JoinError> {
    const room = this.rooms.get(roomId);
    if (!room) {
      return { ok: false, error: "not-found" };
    }
    if (room.players.some((p) => p.id === playerId)) {
      return { ok: true, room };
    }
    if (!this.isJoinable(room)) {
      return { ok: false, error: "room-unavailable" };
    }
    room.players.push(player(playerId, name));
    if (room.players.length === MAX_PLAYERS) {
      this.startRound(room);
    }
    return { ok: true, room };
  }

  joinRandom(playerId: string, name: string): RoomResult<JoinError> {
    const candidates = [...this.rooms.values()].filter(
      (room) => room.visibility === "public" && this.isJoinable(room),
    );
    if (candidates.length === 0) {
      return { ok: false, error: "no-rooms" };
    }
    const index = Math.min(
      candidates.length - 1,
      Math.floor(this.random() * candidates.length),
    );
    const target = candidates[index] as Room;
    return this.joinRoom(target.id, playerId, name);
  }

  guess(roomId: string, playerId: string, letter: string): RoomResult<GuessError> {
    const room = this.rooms.get(roomId);
    if (!room) {
      return { ok: false, error: "not-found" };
    }
    if (!room.round || room.players.length < MAX_PLAYERS) {
      return { ok: false, error: "no-round" };
    }
    const players: readonly [string, string] = [
      room.players[0]!.id,
      room.players[1]!.id,
    ];
    const result = applyGuess(room.round, playerId, letter, players);
    if (!result.accepted) {
      return { ok: false, error: "rejected" };
    }
    room.round = result.round;
    if (result.round.status !== "playing") {
      room.status = "finished";
    }
    return { ok: true, room };
  }

  rematch(roomId: string): RoomResult<RematchError> {
    const room = this.rooms.get(roomId);
    if (!room) {
      return { ok: false, error: "not-found" };
    }
    if (room.status !== "finished") {
      return { ok: false, error: "not-finished" };
    }
    this.startRound(room);
    return { ok: true, room };
  }

  leaveRoom(roomId: string, playerId: string): void {
    const room = this.rooms.get(roomId);
    if (!room) {
      return;
    }
    const before = room.players.length;
    room.players = room.players.filter((p) => p.id !== playerId);
    if (room.players.length === before) {
      return;
    }
    if (room.players.length === 0) {
      this.rooms.delete(roomId);
      return;
    }
    room.status = "waiting";
    room.round = null;
  }

  toView(room: Room): RoomView {
    return {
      id: room.id,
      visibility: room.visibility,
      language: room.language,
      status: room.status,
      players: room.players,
      url: roomUrl(this.baseUrl, room.id),
      round: room.round
        ? {
            masked: maskWord(room.round.word, room.round.guessedLetters),
            word: room.round.status === "playing" ? null : room.round.word,
            guessedLetters: room.round.guessedLetters,
            wrongLetters: room.round.wrongLetters,
            wrongCount: room.round.wrongLetters.length,
            maxWrongAttempts: MAX_WRONG_ATTEMPTS,
            status: room.round.status,
            activePlayerId: room.round.activePlayerId,
          }
        : null,
    };
  }

  private isJoinable(room: Room): boolean {
    return room.status === "waiting" && room.players.length < MAX_PLAYERS;
  }

  private startRound(room: Room): void {
    const word = pickWord(room.language, this.random);
    room.round = createRound(word, room.players[0]!.id);
    room.status = "playing";
  }
}

function player(id: string, name: string): Player {
  return { id, name, connected: true };
}

function defaultId(): string {
  return Math.random().toString(36).slice(2, 8).toUpperCase();
}
