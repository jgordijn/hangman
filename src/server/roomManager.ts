import {
  Room,
  Player,
  Visibility,
  Language,
  RoomStatus,
  LobbyRoom,
  MAX_PLAYERS_PER_ROOM,
} from '../shared/models';
import { config } from './config';
import { generateId } from './utils';

export class RoomManager {
  private rooms: Map<string, Room> = new Map();
  private playerRoomMap: Map<string, string> = new Map();

  createRoom(hostSocketId: string, visibility: Visibility, language: Language): Room {
    const player: Player = {
      id: hostSocketId,
      name: `Player ${hostSocketId.slice(0, 4)}`,
    };

    const room: Room = {
      id: generateId(),
      visibility,
      language,
      status: 'waiting',
      players: [player],
      maxPlayers: MAX_PLAYERS_PER_ROOM,
      round: null,
      createdAt: Date.now(),
    };

    this.rooms.set(room.id, room);
    this.playerRoomMap.set(hostSocketId, room.id);
    return room;
  }

  joinRoom(socketId: string, roomId: string): Room | null {
    const room = this.rooms.get(roomId);
    if (!room) return null;
    if (room.players.length >= room.maxPlayers) return null;
    if (room.status !== 'waiting') return null;
    if (this.playerRoomMap.has(socketId)) return null;

    const player: Player = {
      id: socketId,
      name: `Player ${socketId.slice(0, 4)}`,
    };

    room.players.push(player);
    this.playerRoomMap.set(socketId, room.id);
    return room;
  }

  joinRandomRoom(socketId: string): Room | null {
    const eligibleRooms = Array.from(this.rooms.values()).filter(
      (r) =>
        r.visibility === 'public' &&
        r.status === 'waiting' &&
        r.players.length < r.maxPlayers
    );

    if (eligibleRooms.length === 0) return null;

    // Pick a random eligible room
    const room = eligibleRooms[Math.floor(Math.random() * eligibleRooms.length)];
    return this.joinRoom(socketId, room.id);
  }

  leaveRoom(socketId: string): Room | null {
    const roomId = this.playerRoomMap.get(socketId);
    if (!roomId) return null;

    const room = this.rooms.get(roomId);
    if (!room) return null;

    room.players = room.players.filter((p) => p.id !== socketId);
    this.playerRoomMap.delete(socketId);

    if (room.players.length === 0) {
      this.rooms.delete(roomId);
      return null;
    }

    // Reset room to waiting if game was in progress
    if (room.status === 'playing' || room.status === 'finished') {
      room.status = 'waiting';
      room.round = null;
    }

    return room;
  }

  removePlayer(socketId: string): Room | null {
    return this.leaveRoom(socketId);
  }

  getRoom(roomId: string): Room | null {
    return this.rooms.get(roomId) ?? null;
  }

  getPlayerRoom(socketId: string): string | null {
    return this.playerRoomMap.get(socketId) ?? null;
  }

  getLobbyRooms(): LobbyRoom[] {
    return Array.from(this.rooms.values())
      .filter(
        (r) =>
          r.visibility === 'public' &&
          r.status === 'waiting' &&
          r.players.length < r.maxPlayers
      )
      .map((r) => ({
        id: r.id,
        language: r.language,
        playerCount: r.players.length,
        maxPlayers: r.maxPlayers,
        createdAt: r.createdAt,
      }));
  }

  getRoomLink(roomId: string): string {
    const base = config.baseUrl || `http://localhost:${config.port}`;
    return `${base}/#/room/${roomId}`;
  }
}
