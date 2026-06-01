'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { startServer } = require('../src/server.js');

test('Room Sync API - SSE real-time events', async (t) => {
  const server = await startServer(0);
  const port = server.address().port;

  // 1. Create a room as Alice
  const createRes = await fetch(`http://localhost:${port}/api/rooms`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ hostName: 'Alice', visibility: 'public', language: 'en' })
  });
  const roomData = await createRes.json();
  const roomId = roomData.roomId;
  const hostId = roomData.playerId;

  await t.test('GET /api/rooms/:id/events establishes SSE and pushes updates', async () => {
    // Connect to SSE stream
    const sseRes = await fetch(`http://localhost:${port}/api/rooms/${roomId}/events`);
    assert.strictEqual(sseRes.status, 200);
    assert.strictEqual(sseRes.headers.get('content-type'), 'text/event-stream');

    const reader = sseRes.body.getReader();

    // Read first message (initial state)
    let readResult = await reader.read();
    let text = new TextDecoder().decode(readResult.value);
    
    assert.ok(text.includes('data:'));
    const initialState = JSON.parse(text.replace('data:', '').trim());
    assert.strictEqual(initialState.id, roomId);
    assert.strictEqual(initialState.players.length, 1);
    assert.strictEqual(initialState.players[0].name, 'Alice');

    // Bob joins the room in parallel to trigger a push update
    const joinRes = await fetch(`http://localhost:${port}/api/rooms/${roomId}/join`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerName: 'Bob' })
    });
    assert.strictEqual(joinRes.status, 200);

    // Read second message (updated state showing Bob)
    readResult = await reader.read();
    text = new TextDecoder().decode(readResult.value);
    
    assert.ok(text.includes('data:'));
    const updatedState = JSON.parse(text.replace('data:', '').trim());
    assert.strictEqual(updatedState.players.length, 2);
    assert.strictEqual(updatedState.players[1].name, 'Bob');

    // Close SSE connection
    await reader.cancel();
  });

  await t.test('GET /api/rooms/:id/events returns 404 for nonexistent room', async () => {
    const res = await fetch(`http://localhost:${port}/api/rooms/NONEXISTENT/events`);
    assert.strictEqual(res.status, 404);
    const data = await res.json();
    assert.strictEqual(data.error, 'Room not found');
  });

  // Close server
  await new Promise((resolve) => server.close(resolve));
});
