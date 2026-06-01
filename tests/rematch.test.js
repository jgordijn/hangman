'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { startServer } = require('../src/server.js');

test('Room Rematch API', async (t) => {
  const server = await startServer(0);
  const port = server.address().port;

  // Mock word list to have deterministic words
  const { WORD_LISTS } = require('../src/words.js');
  const originalList = [...WORD_LISTS.nl];
  
  t.afterEach(() => {
    WORD_LISTS.nl = originalList;
  });

  await t.test('triggers rematch and preserves language', async () => {
    // 1. Force the word to 'GALG' initially
    WORD_LISTS.nl = ['GALG'];

    // Create a Dutch room
    const createRes = await fetch(`http://localhost:${port}/api/rooms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ hostName: 'Alice', visibility: 'public', language: 'nl' })
    });
    const roomData = await createRes.json();
    const roomId = roomData.roomId;
    const hostId = roomData.playerId;

    // Bob joins (starts round 1 with 'GALG')
    const joinRes = await fetch(`http://localhost:${port}/api/rooms/${roomId}/join`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerName: 'Bob' })
    });
    const joinData = await joinRes.json();
    const guestId = joinData.playerId;

    // Connect to SSE events
    const sseRes = await fetch(`http://localhost:${port}/api/rooms/${roomId}/events`);
    const reader = sseRes.body.getReader();

    // Read initial round 1 state
    let readResult = await reader.read();
    let text = new TextDecoder().decode(readResult.value);
    const state0 = JSON.parse(text.replace('data:', '').trim());
    assert.strictEqual(state0.status, 'playing');
    assert.strictEqual(state0.round.puzzle.length, 4); // 'GALG' length is 4

    // Try to trigger rematch while game is still playing (should fail)
    const rematchRes1 = await fetch(`http://localhost:${port}/api/rooms/${roomId}/rematch`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    });
    assert.strictEqual(rematchRes1.status, 400);
    const rematchData1 = await rematchRes1.json();
    assert.strictEqual(rematchData1.error, 'Game is not finished');

    // 2. Play the round to win ('GALG' -> 'G', 'A', 'L')
    // Alice guesses 'G'
    await fetch(`http://localhost:${port}/api/rooms/${roomId}/guess`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerId: hostId, letter: 'G' })
    });
    // Bob guesses 'A'
    await fetch(`http://localhost:${port}/api/rooms/${roomId}/guess`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerId: guestId, letter: 'A' })
    });
    // Alice guesses 'L' to win
    await fetch(`http://localhost:${port}/api/rooms/${roomId}/guess`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerId: hostId, letter: 'L' })
    });

    // 3. Force the next word to 'ZADEL' for the rematch
    WORD_LISTS.nl = ['ZADEL'];

    // 4. Trigger rematch now that status is finished
    const rematchRes2 = await fetch(`http://localhost:${port}/api/rooms/${roomId}/rematch`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    });
    assert.strictEqual(rematchRes2.status, 200);
    const rematchData2 = await rematchRes2.json();
    assert.strictEqual(rematchData2.success, true);

    // Read SSE state representing the rematched round
    // Skip old guess events in SSE buffer to get the latest rematch event
    let stateR;
    while (true) {
      readResult = await reader.read();
      text = new TextDecoder().decode(readResult.value);
      
      const lines = text.split('\n\n').filter(line => line.trim().startsWith('data:'));
      if (lines.length > 0) {
        const lastLine = lines[lines.length - 1];
        stateR = JSON.parse(lastLine.replace('data:', '').trim());
        if (stateR.status === 'playing') {
          break;
        }
      }
    }

    assert.strictEqual(stateR.status, 'playing');
    assert.strictEqual(stateR.language, 'nl'); // preserved language
    assert.strictEqual(stateR.round.puzzle.length, 5); // 'ZADEL' length is 5
    assert.strictEqual(stateR.round.wrongAttempts, 0);
    assert.deepStrictEqual(stateR.round.guessedLetters, []);

    await reader.cancel();
  });

  await t.test('POST /api/rooms/:id/rematch handles nonexistent room', async () => {
    const res = await fetch(`http://localhost:${port}/api/rooms/NONEXISTENT/rematch`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    });
    assert.strictEqual(res.status, 404);
    const data = await res.json();
    assert.strictEqual(data.error, 'Room not found');
  });

  // Close server
  await new Promise((resolve) => server.close(resolve));
});
