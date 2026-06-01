'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { startServer } = require('../src/server.js');

test('Room Guess API', async (t) => {
  const server = await startServer(0);
  const port = server.address().port;

  // Create room and join a second player to start the round
  const createRes = await fetch(`http://localhost:${port}/api/rooms`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ hostName: 'Alice', visibility: 'public', language: 'en' })
  });
  const roomData = await createRes.json();
  const roomId = roomData.roomId;
  const hostId = roomData.playerId;

  const joinRes = await fetch(`http://localhost:${port}/api/rooms/${roomId}/join`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ playerName: 'Bob' })
  });
  const joinData = await joinRes.json();
  const guestId = joinData.playerId;

  // We want to force the secret word of the round to a known word for deterministic testing!
  // Since the room manager and room are in memory, let's get the room object and overwrite the secret word.
  const { createServerApp } = require('../src/server.js');
  // Wait, to get access to the in-memory room manager of the running server, we can write a test-only route,
  // or since we are in the same Node.js process, we can't easily reach the local roomManager inside startServer's closure,
  // unless we expose the roomManager, OR we can mock words.js!
  // Mocking words.js is a standard, robust, and clean way in TDD to force the random word!
  // Let's see: since we are requiring src/words.js, we can stub WORD_LISTS.en to only contain 'TESTING'!
  // Let's do that!
  const { WORD_LISTS } = require('../src/words.js');
  const originalEnList = [...WORD_LISTS.en];

  t.afterEach(() => {
    WORD_LISTS.en = originalEnList;
  });

  await t.test('making guesses via API', async () => {
    // Force the word to 'sheriff'
    WORD_LISTS.en = ['SHERIFF'];

    // Create a new room with the mocked word list
    const rRes = await fetch(`http://localhost:${port}/api/rooms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ hostName: 'Alice', visibility: 'public', language: 'en' })
    });
    const rData = await rRes.json();
    const rId = rData.roomId;
    const hId = rData.playerId;

    const jRes = await fetch(`http://localhost:${port}/api/rooms/${rId}/join`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerName: 'Bob' })
    });
    const jData = await jRes.json();
    const gId = jData.playerId;

    // Connect to events to see initial and guess states
    const sseRes = await fetch(`http://localhost:${port}/api/rooms/${rId}/events`);
    const reader = sseRes.body.getReader();

    // Read initial state
    let readResult = await reader.read();
    let text = new TextDecoder().decode(readResult.value);
    const state0 = JSON.parse(text.replace('data:', '').trim());
    assert.strictEqual(state0.round.activePlayerId, hId);
    assert.deepStrictEqual(state0.round.puzzle, ['_', '_', '_', '_', '_', '_', '_']);

    // 1. Host (Alice) makes correct guess 'S'
    const gRes1 = await fetch(`http://localhost:${port}/api/rooms/${rId}/guess`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerId: hId, letter: 'S' })
    });
    assert.strictEqual(gRes1.status, 200);
    const gData1 = await gRes1.json();
    assert.strictEqual(gData1.success, true);

    // Read SSE push event for correct guess
    readResult = await reader.read();
    text = new TextDecoder().decode(readResult.value);
    const state1 = JSON.parse(text.replace('data:', '').trim());
    assert.deepStrictEqual(state1.round.puzzle, ['S', '_', '_', '_', '_', '_', '_']);
    assert.strictEqual(state1.round.activePlayerId, gId); // Turn alternated to Bob

    // 2. Bob tries to guess out of turn as Alice (Alice tries to guess when it is Bob's turn)
    const gRes2 = await fetch(`http://localhost:${port}/api/rooms/${rId}/guess`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerId: hId, letter: 'H' })
    });
    assert.strictEqual(gRes2.status, 400);
    const gData2 = await gRes2.json();
    assert.match(gData2.error, /turn/i);

    // 3. Bob guesses incorrect letter 'X'
    const gRes3 = await fetch(`http://localhost:${port}/api/rooms/${rId}/guess`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerId: gId, letter: 'X' })
    });
    assert.strictEqual(gRes3.status, 200);

    // Read SSE push event for incorrect guess
    readResult = await reader.read();
    text = new TextDecoder().decode(readResult.value);
    const state2 = JSON.parse(text.replace('data:', '').trim());
    assert.strictEqual(state2.round.wrongAttempts, 1);
    assert.strictEqual(state2.round.activePlayerId, hId); // Turn alternated back to Alice

    // 4. Alice tries duplicate guess 'S'
    const gRes4 = await fetch(`http://localhost:${port}/api/rooms/${rId}/guess`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerId: hId, letter: 'S' })
    });
    assert.strictEqual(gRes4.status, 400);
    const gData4 = await gRes4.json();
    assert.match(gData4.error, /guessed/i);

    await reader.cancel();
  });

  await t.test('POST /api/rooms/:id/guess validates params', async () => {
    // Missing playerId
    const res1 = await fetch(`http://localhost:${port}/api/rooms/${roomId}/guess`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ letter: 'A' })
    });
    assert.strictEqual(res1.status, 400);
    const data1 = await res1.json();
    assert.strictEqual(data1.error, 'Player ID is required');

    // Missing letter
    const res2 = await fetch(`http://localhost:${port}/api/rooms/${roomId}/guess`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerId: hostId })
    });
    assert.strictEqual(res2.status, 400);
    const data2 = await res2.json();
    assert.strictEqual(data2.error, 'Letter is required');

    // Nonexistent room
    const res3 = await fetch(`http://localhost:${port}/api/rooms/NONEXISTENT/guess`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerId: hostId, letter: 'A' })
    });
    assert.strictEqual(res3.status, 404);
    const data3 = await res3.json();
    assert.strictEqual(data3.error, 'Room not found');
  });

  await t.test('winning/losing game via API and making guess on inactive game', async () => {
    // 1. Force the word to 'ACE' (3-letter word for quick win)
    const { WORD_LISTS } = require('../src/words.js');
    const originalList = [...WORD_LISTS.en];
    WORD_LISTS.en = ['ACE'];

    try {
      const rRes = await fetch(`http://localhost:${port}/api/rooms`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hostName: 'Alice', visibility: 'public', language: 'en' })
      });
      const rData = await rRes.json();
      const rId = rData.roomId;
      const hId = rData.playerId;

      const jRes = await fetch(`http://localhost:${port}/api/rooms/${rId}/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerName: 'Bob' })
      });
      const jData = await jRes.json();
      const gId = jData.playerId;

      // Alice (host) guesses 'A'
      const gRes1 = await fetch(`http://localhost:${port}/api/rooms/${rId}/guess`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerId: hId, letter: 'A' })
      });
      assert.strictEqual(gRes1.status, 200);

      // Bob guesses 'C'
      const gRes2 = await fetch(`http://localhost:${port}/api/rooms/${rId}/guess`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerId: gId, letter: 'C' })
      });
      assert.strictEqual(gRes2.status, 200);

      // Alice guesses 'E' to win the game
      const gRes3 = await fetch(`http://localhost:${port}/api/rooms/${rId}/guess`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerId: hId, letter: 'E' })
      });
      assert.strictEqual(gRes3.status, 200);

      // Try to guess again now that the game is won/finished
      const gRes4 = await fetch(`http://localhost:${port}/api/rooms/${rId}/guess`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerId: hId, letter: 'X' })
      });
      assert.strictEqual(gRes4.status, 400);
      const gData4 = await gRes4.json();
      assert.strictEqual(gData4.error, 'Game is not currently active');

    } finally {
      WORD_LISTS.en = originalList;
    }
  });

  // Close server
  await new Promise((resolve) => server.close(resolve));
});
