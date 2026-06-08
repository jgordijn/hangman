import {
  MAX_PLAYERS,
  type Language,
  type LobbyRoomSummary,
  type Player,
  type Room,
  type RoomView,
  type Visibility,
} from '../shared/models.js';
import {
  applyGuess,
  createRound,
  toGameView,
  type GuessOutcome,
} from '../shared/gameLogic.js';
import { selectWord } from '../shared/words.js';

/** Machine-readable failure codes surfaced to callers (and on to clients). */
export type RoomErrorCode =
  | 'room-not-found'
  | 'already-in-room'
  | 'room-full'
  | 'no-rooms-available'
  | 'not-in-room'
  | 'round-not-active'
  | 'not-your-turn'
  | 'not-finished';

export class RoomError extends Error {
  override readonly name = 'RoomError';
  constructor(
    readonly code: RoomErrorCode,
    message: string,
  ) {
    super(message);
  }
}

export interface CreateRoomInput {
  host: Player;
  visibility: Visibility;
  language: Language;
}

export interface GuessResult {
  room: Room;
  outcome: GuessOutcome;
}

export interface RoomStoreOptions {
  generateId?: () => string;
  random?: () => number;
  now?: () => number;
}

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 6;

/** Generates a short, unambiguous room code (no easily confused characters). */
export function generateRoomCode(random: () => number): string {
  let code = '';
  for (let i = 0; i < CODE_LENGTH; i += 1) {
    code += CODE_ALPHABET[Math.floor(random() * CODE_ALPHABET.length)];
  }
  return code;
}

/**
 * Authoritative in-memory store for rooms and their game state. All lifecycle
 * transitions, joinability rules, turn enforcement and round handling live
 * here so both players always observe one coherent server-owned state.
 */
export class RoomStore {
  private readonly rooms = new Map<string, Room>();
  private readonly generateId: () => string;
  private readonly random: () => number;
  private readonly now: () => number;

  constructor(options: RoomStoreOptions = {}) {
    this.random = options.random ?? Math.random;
    this.now = options.now ?? Date.now;
    this.generateId = options.generateId ?? (() => generateRoomCode(this.random));
  }

  createRoom(input: CreateRoomInput): Room {
    const room: Room = {
      id: this.generateId(),
      visibility: input.visibility,
      language: input.language,
      status: 'waiting',
      players: [input.host],
      hostId: input.host.id,
      round: null,
      activePlayerId: null,
      createdAt: this.now(),
    };
    this.rooms.set(room.id, room);
    return room;
  }

  getRoom(id: string): Room | undefined {
    return this.rooms.get(id);
  }

  private requireRoom(id: string): Room {
    const room = this.rooms.get(id);
    if (!room) {
      throw new RoomError('room-not-found', `Room ${id} does not exist`);
    }
    return room;
  }

  private requireMember(room: Room, playerId: string): Player {
    const player = room.players.find((p) => p.id === playerId);
    if (!player) {
      throw new RoomError('not-in-room', 'You are not in this room');
    }
    return player;
  }

  joinRoom(roomId: string, player: Player): Room {
    const room = this.requireRoom(roomId);
    if (room.players.some((p) => p.id === player.id)) {
      throw new RoomError('already-in-room', 'You are already in this room');
    }
    // A room only ever has fewer than two players while it is waiting, so the
    // capacity check fully expresses joinability.
    if (room.players.length >= MAX_PLAYERS) {
      throw new RoomError('room-full', 'This room is already full');
    }
    room.players.push(player);
    if (room.players.length === MAX_PLAYERS) {
      this.startRound(room);
    }
    return room;
  }

  private isJoinablePublic(room: Room): boolean {
    return (
      room.visibility === 'public' &&
      room.status === 'waiting' &&
      room.players.length < MAX_PLAYERS
    );
  }

  listPublicWaitingRooms(): LobbyRoomSummary[] {
    const summaries: LobbyRoomSummary[] = [];
    for (const room of this.rooms.values()) {
      if (this.isJoinablePublic(room)) {
        summaries.push({
          id: room.id,
          language: room.language,
          playerCount: room.players.length,
        });
      }
    }
    return summaries;
  }

  joinRandom(player: Player): Room {
    const eligible = [...this.rooms.values()].filter(
      (room) => this.isJoinablePublic(room) && !room.players.some((p) => p.id === player.id),
    );
    if (eligible.length === 0) {
      throw new RoomError('no-rooms-available', 'No public rooms are available right now');
    }
    const room = eligible[Math.floor(this.random() * eligible.length)];
    return this.joinRoom(room.id, player);
  }

  private startRound(room: Room): void {
    room.round = createRound(selectWord(room.language, this.random));
    room.status = 'playing';
    room.activePlayerId = room.players[0].id;
  }

  private otherPlayerId(room: Room, playerId: string): string {
    return room.players.find((p) => p.id !== playerId)!.id;
  }

  guess(roomId: string, playerId: string, letter: string): GuessResult {
    const room = this.requireRoom(roomId);
    this.requireMember(room, playerId);
    if (room.status !== 'playing' || room.round === null) {
      throw new RoomError('round-not-active', 'There is no active round to guess in');
    }
    if (room.activePlayerId !== playerId) {
      throw new RoomError('not-your-turn', 'It is the other player’s turn');
    }

    const { round, outcome } = applyGuess(room.round, letter);
    if (outcome === 'duplicate' || outcome === 'invalid') {
      return { room, outcome };
    }

    room.round = round;
    if (round.status === 'playing') {
      room.activePlayerId = this.otherPlayerId(room, playerId);
    } else {
      room.status = 'finished';
      room.activePlayerId = null;
    }
    return { room, outcome };
  }

  rematch(roomId: string, playerId: string): Room {
    const room = this.requireRoom(roomId);
    this.requireMember(room, playerId);
    if (room.status !== 'finished') {
      throw new RoomError('not-finished', 'The current round is not finished yet');
    }
    this.startRound(room);
    return room;
  }

  leaveRoom(roomId: string, playerId: string): Room | null {
    const room = this.requireRoom(roomId);
    this.requireMember(room, playerId);
    room.players = room.players.filter((p) => p.id !== playerId);
    if (room.players.length === 0) {
      this.rooms.delete(roomId);
      return null;
    }
    // A single remaining player cannot continue, so reset the room to waiting.
    room.status = 'waiting';
    room.round = null;
    room.activePlayerId = null;
    room.hostId = room.players[0].id;
    return room;
  }

  toRoomView(room: Room): RoomView {
    return {
      id: room.id,
      visibility: room.visibility,
      language: room.language,
      status: room.status,
      players: room.players,
      hostId: room.hostId,
      activePlayerId: room.activePlayerId,
      game: room.round ? toGameView(room.round) : null,
    };
  }
}
