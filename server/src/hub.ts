import {
  type ClientMessage,
  type ErrorCode,
  type Language,
  MAX_PLAYERS_PER_ROOM,
  type PublicRoomSummary,
  type RoomView,
  type ServerMessage,
  type Visibility,
} from '@hangman/shared';
import { applyGuess, newRound, type Round, toGameView } from './game.js';
import { createPlayerName, createRoomId } from './identity.js';
import { roomUrl } from './config.js';
import type { RandomSource } from './words/wordlists.js';

/** A transport-agnostic connection the hub can push messages to. */
export interface Client {
  send(message: ServerMessage): void;
}

interface RoomPlayer {
  id: string;
  name: string;
  client: Client;
}

interface Room {
  id: string;
  visibility: Visibility;
  language: Language;
  status: 'waiting' | 'playing' | 'finished';
  players: RoomPlayer[];
  hostId: string;
  url: string;
  round: Round | null;
  /** Rounds started so far; used to alternate who guesses first. */
  roundsStarted: number;
}

interface ClientInfo {
  id: string;
  name: string;
  baseUrl: string;
  roomId: string | null;
}

export interface HubDeps {
  createId: () => string;
  createName: () => string;
  random: RandomSource;
}

const defaultDeps: HubDeps = {
  createId: () => createRoomId(),
  createName: () => createPlayerName(),
  random: Math.random,
};

export class GameHub {
  private readonly rooms = new Map<string, Room>();
  private readonly clients = new Map<Client, ClientInfo>();
  private readonly lobbyClients = new Set<Client>();
  private readonly deps: HubDeps;
  /** Per-connection session ids, never accepted from client input. */
  private playerSeq = 0;

  constructor(deps: Partial<HubDeps> = {}) {
    this.deps = { ...defaultDeps, ...deps };
  }

  connect(client: Client, baseUrl: string): void {
    this.clients.set(client, {
      id: `P${++this.playerSeq}`,
      name: this.deps.createName(),
      baseUrl,
      roomId: null,
    });
  }

  disconnect(client: Client): void {
    this.leaveRoom(client);
    this.lobbyClients.delete(client);
    this.clients.delete(client);
  }

  handle(client: Client, message: ClientMessage): void {
    const info = this.clients.get(client);
    if (!info) return;

    switch (message.type) {
      case 'subscribeLobby':
        return this.subscribeLobby(client);
      case 'createRoom':
        return this.createRoom(client, info, message.visibility, message.language);
      case 'joinRoom':
        return this.joinRoom(client, info, message.roomId);
      case 'joinRandom':
        return this.joinRandom(client, info);
      case 'guess':
        return this.guess(client, info, message.letter);
      case 'rematch':
        return this.rematch(client, info);
      case 'leave':
        return this.leave(client);
      default:
        return sendError(client, 'bad_request', 'Unknown request.');
    }
  }

  private subscribeLobby(client: Client): void {
    this.lobbyClients.add(client);
    client.send({ type: 'lobby', rooms: this.lobbySummaries() });
  }

  private createRoom(
    client: Client,
    info: ClientInfo,
    visibility: Visibility,
    language: Language,
  ): void {
    this.lobbyClients.delete(client);
    const id = this.uniqueRoomId();
    const room: Room = {
      id,
      visibility,
      language,
      status: 'waiting',
      players: [{ id: info.id, name: info.name, client }],
      hostId: info.id,
      url: roomUrl(info.baseUrl, id),
      round: null,
      roundsStarted: 0,
    };
    this.rooms.set(id, room);
    info.roomId = id;
    this.broadcastRoom(room);
    this.broadcastLobby();
  }

  private joinRoom(client: Client, info: ClientInfo, roomId: string): void {
    const room = this.rooms.get(roomId.toUpperCase());
    if (!room) return sendError(client, 'room_not_found', 'That table does not exist.');
    if (info.roomId === room.id) return this.sendRoomTo(room, client, info.id);
    if (room.players.length >= MAX_PLAYERS_PER_ROOM) {
      return sendError(client, 'room_full', 'That table is already full.');
    }
    this.addPlayer(room, client, info);
  }

  private joinRandom(client: Client, info: ClientInfo): void {
    const candidates = [...this.rooms.values()].filter(
      (room) => isJoinablePublic(room) && room.id !== info.roomId,
    );
    if (candidates.length === 0) {
      return sendError(client, 'no_public_rooms', 'No open tables right now. Start one!');
    }
    const room = candidates[Math.floor(this.deps.random() * candidates.length)];
    this.addPlayer(room, client, info);
  }

  private addPlayer(room: Room, client: Client, info: ClientInfo): void {
    this.lobbyClients.delete(client);
    room.players.push({ id: info.id, name: info.name, client });
    info.roomId = room.id;
    if (room.players.length === MAX_PLAYERS_PER_ROOM) {
      this.startRound(room);
    }
    this.broadcastRoom(room);
    this.broadcastLobby();
  }

  private guess(client: Client, info: ClientInfo, letter: string): void {
    const room = this.roomOf(info);
    if (!room || !room.round || room.status !== 'playing') {
      return sendError(client, 'not_in_room', 'No active round to play.');
    }
    const other = room.players.find((p) => p.id !== info.id);
    if (!other) return sendError(client, 'not_in_room', 'Waiting for a second player.');

    const result = applyGuess(room.round, info.id, letter, other.id);
    if (!result.ok) {
      if (result.reason === 'not_your_turn') {
        return sendError(client, 'not_your_turn', "Hold on — it's not your turn.");
      }
      return sendError(client, 'invalid_guess', 'That guess cannot be played.');
    }
    room.round = result.round;
    if (result.round.outcome !== null) room.status = 'finished';
    this.broadcastRoom(room);
  }

  private rematch(client: Client, info: ClientInfo): void {
    const room = this.roomOf(info);
    if (!room) return sendError(client, 'not_in_room', 'You are not at a table.');
    if (room.players.length !== MAX_PLAYERS_PER_ROOM) {
      return sendError(client, 'not_in_room', 'Need two players to deal again.');
    }
    this.startRound(room);
    this.broadcastRoom(room);
  }

  private leave(client: Client): void {
    this.leaveRoom(client);
    client.send({ type: 'leftRoom' });
    this.subscribeLobby(client);
  }

  /** Remove the client from its room, ending or reopening the room as needed. */
  private leaveRoom(client: Client): void {
    const info = this.clients.get(client);
    if (!info || info.roomId === null) return;
    const room = this.rooms.get(info.roomId);
    info.roomId = null;
    if (!room) return;

    room.players = room.players.filter((p) => p.client !== client);
    if (room.players.length === 0) {
      this.rooms.delete(room.id);
      this.broadcastLobby();
      return;
    }
    // A partner left: reopen the table for a new second player.
    room.status = 'waiting';
    room.round = null;
    room.hostId = room.players[0].id;
    this.broadcastRoom(room);
    this.broadcastLobby();
  }

  private startRound(room: Room): void {
    const starter = room.players[room.roundsStarted % room.players.length];
    room.round = newRound(room.language, starter.id, this.deps.random);
    room.roundsStarted += 1;
    room.status = 'playing';
  }

  private uniqueRoomId(): string {
    let id = this.deps.createId();
    while (this.rooms.has(id)) id = this.deps.createId();
    return id;
  }

  private roomOf(info: ClientInfo): Room | undefined {
    return info.roomId ? this.rooms.get(info.roomId) : undefined;
  }

  private broadcastRoom(room: Room): void {
    for (const player of room.players) {
      player.client.send({ type: 'roomState', room: viewFor(room, player.id) });
    }
  }

  private sendRoomTo(room: Room, client: Client, playerId: string): void {
    client.send({ type: 'roomState', room: viewFor(room, playerId) });
  }

  private broadcastLobby(): void {
    const rooms = this.lobbySummaries();
    for (const client of this.lobbyClients) {
      client.send({ type: 'lobby', rooms });
    }
  }

  private lobbySummaries(): PublicRoomSummary[] {
    return [...this.rooms.values()].filter(isJoinablePublic).map((room) => ({
      id: room.id,
      language: room.language,
      playerCount: room.players.length,
      maxPlayers: MAX_PLAYERS_PER_ROOM,
      url: room.url,
    }));
  }
}

function isJoinablePublic(room: Room): boolean {
  return (
    room.visibility === 'public' &&
    room.status === 'waiting' &&
    room.players.length < MAX_PLAYERS_PER_ROOM
  );
}

function viewFor(room: Room, playerId: string): RoomView {
  return {
    id: room.id,
    visibility: room.visibility,
    language: room.language,
    status: room.status,
    players: room.players.map((p) => ({ id: p.id, name: p.name, connected: true })),
    hostId: room.hostId,
    url: room.url,
    you: playerId,
    game: room.round ? toGameView(room.round) : null,
  };
}

function sendError(client: Client, code: ErrorCode, message: string): void {
  client.send({ type: 'error', code, message });
}
