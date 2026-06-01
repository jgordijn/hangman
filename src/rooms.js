'use strict';

const crypto = require('crypto');
const { Room } = require('./models.js');

class RoomManager {
  constructor() {
    this.rooms = new Map();
    this.listeners = new Map();
  }

  generateId() {
    let id;
    do {
      id = crypto.randomBytes(3).toString('hex').toUpperCase();
    } while (this.rooms.has(id));
    return id;
  }

  createRoom(hostPlayer, visibility = 'public', language = 'en') {
    const id = this.generateId();
    const room = new Room(id, hostPlayer, visibility, language);
    this.rooms.set(id, room);
    return id;
  }

  getRoom(roomId) {
    return this.rooms.get(roomId);
  }

  getAllRooms() {
    return Array.from(this.rooms.values());
  }

  removeRoom(roomId) {
    this.rooms.delete(roomId);
    this.listeners.delete(roomId);
  }

  addListener(roomId, res) {
    if (!this.listeners.has(roomId)) {
      this.listeners.set(roomId, new Set());
    }
    this.listeners.get(roomId).add(res);
  }

  removeListener(roomId, res) {
    const set = this.listeners.get(roomId);
    if (set) {
      set.delete(res);
      if (set.size === 0) {
        this.listeners.delete(roomId);
      }
    }
  }

  notifyRoomChanged(roomId) {
    const room = this.getRoom(roomId);
    const set = this.listeners.get(roomId);
    if (set && room) {
      const dataString = `data: ${JSON.stringify(room.toPublicJSON())}\n\n`;
      for (const res of set) {
        res.write(dataString);
      }
    }
  }
}

module.exports = {
  RoomManager
};
