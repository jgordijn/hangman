'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { startServer } = require('../src/server.js');

test('Room API - Create and Join Room', async (t) => {
  const server = await startServer(0);
  const port = server.address().port;
  
  await t.test('POST /api/rooms creates a room', async () => {
    const res = await fetch(`http://localhost:${port}/api/rooms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        hostName: 'Alice',
        visibility: 'private',
        language: 'nl'
      })
    });
    
    assert.strictEqual(res.status, 201);
    const data = await res.json();
    assert.ok(data.roomId);
    assert.ok(data.playerId);
    assert.ok(data.roomUrl.includes(`/room/${data.roomId}`));
    
    // Test direct link join
    const roomId = data.roomId;
    
    // Join as Bob
    const joinRes = await fetch(`http://localhost:${port}/api/rooms/${roomId}/join`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerName: 'Bob' })
    });
    
    assert.strictEqual(joinRes.status, 200);
    const joinData = await joinRes.json();
    assert.ok(joinData.success);
    assert.ok(joinData.playerId);
    assert.notStrictEqual(joinData.playerId, data.playerId);
    
    // Try to join a third player (should be rejected as full)
    const joinRes3 = await fetch(`http://localhost:${port}/api/rooms/${roomId}/join`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerName: 'Charlie' })
    });
    
    assert.strictEqual(joinRes3.status, 400);
    const joinData3 = await joinRes3.json();
    assert.strictEqual(joinData3.error, 'Room is full');
  });

  await t.test('POST /api/rooms with missing hostName fails', async () => {
    const res = await fetch(`http://localhost:${port}/api/rooms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ visibility: 'public', language: 'en' })
    });
    assert.strictEqual(res.status, 400);
    const data = await res.json();
    assert.strictEqual(data.error, 'Host name is required');
  });

  await t.test('POST /api/rooms/:id/join with missing playerName fails', async () => {
    const res = await fetch(`http://localhost:${port}/api/rooms/NONEXISTENT/join`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({})
    });
    assert.strictEqual(res.status, 400);
    const data = await res.json();
    assert.strictEqual(data.error, 'Player name is required');
  });

  await t.test('POST /api/rooms/:id/join with invalid roomId returns 404', async () => {
    const res = await fetch(`http://localhost:${port}/api/rooms/NONEXISTENT/join`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerName: 'Bob' })
    });
    assert.strictEqual(res.status, 404);
    const data = await res.json();
    assert.strictEqual(data.error, 'Room not found');
  });

  await t.test('GET /api/rooms returns eligible public waiting rooms', async () => {
    // 1. Create a public waiting room
    const createPubRes = await fetch(`http://localhost:${port}/api/rooms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ hostName: 'PubHost', visibility: 'public', language: 'en' })
    });
    const pubRoomData = await createPubRes.json();
    const pubRoomId = pubRoomData.roomId;

    // 2. Create a private waiting room
    const createPrivRes = await fetch(`http://localhost:${port}/api/rooms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ hostName: 'PrivHost', visibility: 'private', language: 'nl' })
    });
    const privRoomData = await createPrivRes.json();
    const privRoomId = privRoomData.roomId;

    // 3. Fetch public rooms (should only return the public one)
    const listRes1 = await fetch(`http://localhost:${port}/api/rooms`);
    assert.strictEqual(listRes1.status, 200);
    const rooms1 = await listRes1.json();
    
    // Check that public room is in the list, and private is NOT
    const pubInList = rooms1.find(r => r.id === pubRoomId);
    const privInList = rooms1.find(r => r.id === privRoomId);
    assert.ok(pubInList);
    assert.ok(!privInList);
    assert.strictEqual(pubInList.language, 'en');
    assert.strictEqual(pubInList.visibility, 'public');
    assert.strictEqual(pubInList.status, 'waiting');
    assert.strictEqual(pubInList.players.length, 1);
    assert.strictEqual(pubInList.players[0].name, 'PubHost');

    // 4. Bob joins the public room (making it full)
    await fetch(`http://localhost:${port}/api/rooms/${pubRoomId}/join`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerName: 'Bob' })
    });

    // 5. Fetch public rooms again (the public room should now be gone from the list because it is full)
    const listRes2 = await fetch(`http://localhost:${port}/api/rooms`);
    const rooms2 = await listRes2.json();
    const pubInListAfterJoin = rooms2.find(r => r.id === pubRoomId);
    assert.ok(!pubInListAfterJoin);
  });

  await t.test('POST /api/rooms/join-random joins a random public waiting room', async () => {
    // 1. Join random when nothing is available
    const joinRes1 = await fetch(`http://localhost:${port}/api/rooms/join-random`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerName: 'Bob' })
    });
    assert.strictEqual(joinRes1.status, 404);
    const joinData1 = await joinRes1.json();
    assert.strictEqual(joinData1.error, 'No public waiting rooms available');

    // 2. Create private room
    await fetch(`http://localhost:${port}/api/rooms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ hostName: 'PrivHost', visibility: 'private' })
    });

    // 3. Join random should still fail since private rooms are excluded
    const joinRes2 = await fetch(`http://localhost:${port}/api/rooms/join-random`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerName: 'Bob' })
    });
    assert.strictEqual(joinRes2.status, 404);

    // 4. Create public room
    const createPubRes = await fetch(`http://localhost:${port}/api/rooms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ hostName: 'PubHost', visibility: 'public', language: 'en' })
    });
    const pubRoomData = await createPubRes.json();
    const pubRoomId = pubRoomData.roomId;

    // 5. Join random should now succeed and join that public room
    const joinRes3 = await fetch(`http://localhost:${port}/api/rooms/join-random`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerName: 'Bob' })
    });
    assert.strictEqual(joinRes3.status, 200);
    const joinData3 = await joinRes3.json();
    assert.strictEqual(joinData3.success, true);
    assert.strictEqual(joinData3.roomId, pubRoomId);
    assert.ok(joinData3.playerId);

    // 6. Join random again (room is full now) should fail
    const joinRes4 = await fetch(`http://localhost:${port}/api/rooms/join-random`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerName: 'Charlie' })
    });
    assert.strictEqual(joinRes4.status, 404);
  });

  await t.test('POST /api/rooms/join-random with missing playerName fails', async () => {
    const res = await fetch(`http://localhost:${port}/api/rooms/join-random`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({})
    });
    assert.strictEqual(res.status, 400);
    const data = await res.json();
    assert.strictEqual(data.error, 'Player name is required');
  });

  // Close server
  await new Promise((resolve) => server.close(resolve));
});
