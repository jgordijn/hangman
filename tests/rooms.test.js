'use strict';

const test = require('node:test');
const assert = require('node:assert');

test('RoomManager basics', (t) => {
  const { RoomManager } = require('../src/rooms.js');
  const { Player } = require('../src/models.js');
  
  const manager = new RoomManager();
  const host = new Player('p1', 'Alice', 'host');
  
  // Create public English room
  const roomId1 = manager.createRoom(host, 'public', 'en');
  assert.strictEqual(typeof roomId1, 'string');
  assert.ok(roomId1.length >= 4);
  
  // Retrieve room
  const room1 = manager.getRoom(roomId1);
  assert.ok(room1);
  assert.strictEqual(room1.id, roomId1);
  assert.strictEqual(room1.visibility, 'public');
  assert.strictEqual(room1.language, 'en');
  assert.strictEqual(room1.status, 'waiting');
  assert.strictEqual(room1.players[0].name, 'Alice');
  
  // Create another room (should have different ID)
  const host2 = new Player('p2', 'Bob', 'host');
  const roomId2 = manager.createRoom(host2, 'private', 'nl');
  assert.notStrictEqual(roomId1, roomId2);
  
  const room2 = manager.getRoom(roomId2);
  assert.strictEqual(room2.visibility, 'private');
  assert.strictEqual(room2.language, 'nl');
  
  // Get all rooms
  const allRooms = manager.getAllRooms();
  assert.strictEqual(allRooms.length, 2);
  
  // Remove room
  manager.removeRoom(roomId1);
  assert.strictEqual(manager.getRoom(roomId1), undefined);
  assert.strictEqual(manager.getAllRooms().length, 1);
});

test('RoomManager listeners and notifications', () => {
  const { RoomManager } = require('../src/rooms.js');
  const { Player } = require('../src/models.js');
  
  const manager = new RoomManager();
  const host = new Player('p1', 'Alice', 'host');
  const roomId = manager.createRoom(host, 'public', 'en');
  
  // Create mock res object
  let writeCalled = 0;
  let lastWriteData = null;
  const mockRes = {
    write(data) {
      writeCalled++;
      lastWriteData = data;
    }
  };
  
  // Add listener
  manager.addListener(roomId, mockRes);
  
  // Notify
  manager.notifyRoomChanged(roomId);
  assert.strictEqual(writeCalled, 1);
  assert.match(lastWriteData, /data: \{.*"id":\s*"\w+".*\}/);
  
  // Remove listener
  manager.removeListener(roomId, mockRes);
  
  // Notify again (should not write to mockRes anymore)
  manager.notifyRoomChanged(roomId);
  assert.strictEqual(writeCalled, 1);
  
  // Removing nonexistent listener or nonexistent room shouldn't throw
  manager.removeListener('NONEXISTENT', mockRes);
});

