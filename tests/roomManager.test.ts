import { describe, it, expect, beforeEach } from 'vitest';
import { RoomManager } from '../../src/server/roomManager';
import { Room, Visibility, Language } from '../../src/shared/models';

describe('RoomManager', () => {
  let manager: RoomManager;

  beforeEach(() => {
    manager = new RoomManager();
  });

  describe('createRoom', () => {
    it('should create a public English room', () => {
      const room = manager.createRoom('socket1', 'public', 'english');
      expect(room.visibility).toBe('public');
      expect(room.language).toBe('english');
      expect(room.status).toBe('waiting');
      expect(room.players).toHaveLength(1);
      expect(room.players[0].id).toBe('socket1');
      expect(room.round).toBeNull();
    });

    it('should create a private Dutch room', () => {
      const room = manager.createRoom('socket1', 'private', 'dutch');
      expect(room.visibility).toBe('private');
      expect(room.language).toBe('dutch');
    });

    it('should generate a unique room id', () => {
      const room1 = manager.createRoom('s1', 'public', 'english');
      const room2 = manager.createRoom('s2', 'public', 'english');
      expect(room1.id).not.toBe(room2.id);
    });
  });

  describe('joinRoom', () => {
    it('should allow a second player to join a waiting room', () => {
      manager.createRoom('socket1', 'public', 'english');
      const room = manager.joinRoom('socket2', manager.getRoom(manager.getPlayerRoom('socket1')!)!.id);
      expect(room).not.toBeNull();
      expect(room!.players).toHaveLength(2);
    });

    it('should reject joining a full room', () => {
      const room1 = manager.createRoom('s1', 'public', 'english');
      manager.joinRoom('s2', room1.id);
      const result = manager.joinRoom('s3', room1.id);
      expect(result).toBeNull();
    });

    it('should reject joining a room that does not exist', () => {
      const result = manager.joinRoom('s1', 'NONEXIST');
      expect(result).toBeNull();
    });
  });

  describe('joinRandomRoom', () => {
    it('should assign a player to a random public waiting room', () => {
      manager.createRoom('s1', 'public', 'english');
      const room = manager.joinRandomRoom('s2');
      expect(room).not.toBeNull();
      expect(room!.players).toHaveLength(2);
    });

    it('should return null when no public rooms are available', () => {
      const result = manager.joinRandomRoom('s1');
      expect(result).toBeNull();
    });

    it('should not assign to private rooms', () => {
      manager.createRoom('s1', 'private', 'english');
      const result = manager.joinRandomRoom('s2');
      expect(result).toBeNull();
    });

    it('should not assign to full rooms', () => {
      const room = manager.createRoom('s1', 'public', 'english');
      manager.joinRoom('s2', room.id);
      const result = manager.joinRandomRoom('s3');
      expect(result).toBeNull();
    });
  });

  describe('leaveRoom', () => {
    it('should remove a player from the room', () => {
      const room = manager.createRoom('s1', 'public', 'english');
      manager.joinRoom('s2', room.id);
      const result = manager.leaveRoom('s2');
      expect(result).not.toBeNull();
      expect(result!.players).toHaveLength(1);
    });

    it('should delete room when last player leaves', () => {
      manager.createRoom('s1', 'public', 'english');
      const result = manager.leaveRoom('s1');
      expect(result).toBeNull(); // room deleted
    });

    it('should reset room to waiting when player leaves during game', () => {
      const room = manager.createRoom('s1', 'public', 'english');
      manager.joinRoom('s2', room.id);
      // Simulate playing state
      const r = manager.getRoom(room.id)!;
      r.status = 'playing';
      manager.leaveRoom('s2');
      const updated = manager.getRoom(room.id)!;
      expect(updated.status).toBe('waiting');
      expect(updated.round).toBeNull();
    });
  });

  describe('getLobbyRooms', () => {
    it('should only show public waiting rooms with open slots', () => {
      manager.createRoom('s1', 'public', 'english');
      manager.createRoom('s2', 'private', 'dutch');
      const rooms = manager.getLobbyRooms();
      expect(rooms).toHaveLength(1);
      expect(rooms[0].language).toBe('english');
    });

    it('should not show full rooms', () => {
      const room = manager.createRoom('s1', 'public', 'english');
      manager.joinRoom('s2', room.id);
      const rooms = manager.getLobbyRooms();
      expect(rooms).toHaveLength(0);
    });
  });

  describe('getPlayerRoom', () => {
    it('should return room id for a player in a room', () => {
      const room = manager.createRoom('s1', 'public', 'english');
      expect(manager.getPlayerRoom('s1')).toBe(room.id);
    });

    it('should return null for a player not in a room', () => {
      expect(manager.getPlayerRoom('s1')).toBeNull();
    });
  });
});
