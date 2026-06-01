'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { startServer } = require('../src/server.js');

test('Automatic Round Generation on 2nd Player Join', async (t) => {
  const server = await startServer(0);
  const port = server.address().port;

  await t.test('joins second player and starts round', async () => {
    // 1. Create a public Dutch room as Alice
    const createRes = await fetch(`http://localhost:${port}/api/rooms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ hostName: 'Alice', visibility: 'public', language: 'nl' })
    });
    const roomData = await createRes.json();
    const roomId = roomData.roomId;
    const hostId = roomData.playerId;

    // Connect to SSE stream to observe the real-time transition
    const sseRes = await fetch(`http://localhost:${port}/api/rooms/${roomId}/events`);
    const reader = sseRes.body.getReader();

    // Read initial waiting state
    let readResult = await reader.read();
    let text = new TextDecoder().decode(readResult.value);
    const initialState = JSON.parse(text.replace('data:', '').trim());
    assert.strictEqual(initialState.status, 'waiting');
    assert.strictEqual(initialState.round, null);

    // 2. Bob joins the room
    const joinRes = await fetch(`http://localhost:${port}/api/rooms/${roomId}/join`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerName: 'Bob' })
    });
    assert.strictEqual(joinRes.status, 200);

    // Read updated state (should now show status='playing' and round started)
    readResult = await reader.read();
    text = new TextDecoder().decode(readResult.value);
    const updatedState = JSON.parse(text.replace('data:', '').trim());
    
    assert.strictEqual(updatedState.status, 'playing');
    assert.ok(updatedState.round);
    assert.strictEqual(updatedState.round.outcome, 'playing');
    assert.strictEqual(updatedState.round.activePlayerId, hostId); // Host goes first
    assert.strictEqual(updatedState.round.wrongAttempts, 0);
    assert.deepStrictEqual(updatedState.round.guessedLetters, []);
    
    // Check that puzzle matches a valid Dutch word length
    assert.ok(updatedState.round.puzzle.length >= 3);
    assert.ok(updatedState.round.puzzle.every(c => c === '_'));

    await reader.cancel();
  });

  // Close server
  await new Promise((resolve) => server.close(resolve));
});
