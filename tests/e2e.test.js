'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { startServer } = require('../src/server.js');

test('End-to-End System Validation', async (t) => {
  // Start server on dynamic port
  const server = await startServer(0);
  const port = server.address().port;

  // Stash original word list to overwrite with deterministic test words
  const { WORD_LISTS } = require('../src/words.js');
  const originalEnList = [...WORD_LISTS.en];
  const originalNlList = [...WORD_LISTS.nl];

  t.afterEach(() => {
    WORD_LISTS.en = originalEnList;
    WORD_LISTS.nl = originalNlList;
  });

  await t.test('E2E: Bilingual public room, direct link, alternating guesses, win & rematch', async () => {
    WORD_LISTS.en = ['CANYON']; // 6-letter word

    // 1. Host (Alice) creates a public English room
    const createRes = await fetch(`http://localhost:${port}/api/rooms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ hostName: 'Alice', visibility: 'public', language: 'en' })
    });
    assert.strictEqual(createRes.status, 201);
    const roomData = await createRes.json();
    const roomId = roomData.roomId;
    const hostId = roomData.playerId;
    assert.ok(roomId);
    assert.ok(hostId);
    assert.ok(roomData.roomUrl.includes(`/room/${roomId}`));

    // 2. Guest (Bob) fetches public rooms list (should see Alice's room)
    const lobbyRes = await fetch(`http://localhost:${port}/api/rooms`);
    assert.strictEqual(lobbyRes.status, 200);
    const lobbyRooms = await lobbyRes.json();
    const roomInLobby = lobbyRooms.find(r => r.id === roomId);
    assert.ok(roomInLobby);
    assert.strictEqual(roomInLobby.language, 'en');
    assert.strictEqual(roomInLobby.visibility, 'public');
    assert.strictEqual(roomInLobby.status, 'waiting');
    assert.strictEqual(roomInLobby.players.length, 1);
    assert.strictEqual(roomInLobby.players[0].name, 'Alice');

    // Establish real-time sync stream for Alice
    const sseRes = await fetch(`http://localhost:${port}/api/rooms/${roomId}/events`);
    const reader = sseRes.body.getReader();

    // Read initial waiting state
    let readResult = await reader.read();
    let text = new TextDecoder().decode(readResult.value);
    let state = JSON.parse(text.split('\n\n')[0].replace('data:', '').trim());
    assert.strictEqual(state.status, 'waiting');

    // 3. Bob joins using the direct room ID (simulates clicking join or direct link)
    const joinRes = await fetch(`http://localhost:${port}/api/rooms/${roomId}/join`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerName: 'Bob' })
    });
    assert.strictEqual(joinRes.status, 200);
    const joinData = await joinRes.json();
    const guestId = joinData.playerId;
    assert.ok(guestId);

    // Read real-time update push representing transition into game with word 'CANYON'
    readResult = await reader.read();
    text = new TextDecoder().decode(readResult.value);
    const lines = text.split('\n\n').filter(l => l.trim().startsWith('data:'));
    state = JSON.parse(lines[lines.length - 1].replace('data:', '').trim());
    
    assert.strictEqual(state.status, 'playing');
    assert.ok(state.round);
    assert.strictEqual(state.round.activePlayerId, hostId); // Alice goes first
    assert.deepStrictEqual(state.round.puzzle, ['_', '_', '_', '_', '_', '_']);

    // 4. Bob tries to guess out of turn (should be rejected)
    const guessRes0 = await fetch(`http://localhost:${port}/api/rooms/${roomId}/guess`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerId: guestId, letter: 'C' })
    });
    assert.strictEqual(guessRes0.status, 400);

    // 5. Alice guesses correct letter 'C'
    const guessRes1 = await fetch(`http://localhost:${port}/api/rooms/${roomId}/guess`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerId: hostId, letter: 'C' })
    });
    assert.strictEqual(guessRes1.status, 200);

    // Read state change (should show 'C' revealed and active player is Bob)
    readResult = await reader.read();
    text = new TextDecoder().decode(readResult.value);
    state = JSON.parse(text.split('\n\n').filter(l => l.trim().startsWith('data:'))[0].replace('data:', '').trim());
    assert.deepStrictEqual(state.round.puzzle, ['C', '_', '_', '_', '_', '_']);
    assert.strictEqual(state.round.activePlayerId, guestId);

    // 6. Bob guesses incorrect letter 'Z'
    const guessRes2 = await fetch(`http://localhost:${port}/api/rooms/${roomId}/guess`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerId: guestId, letter: 'Z' })
    });
    assert.strictEqual(guessRes2.status, 200);

    // Read state change (should show wrong attempts incremented and active player is Alice)
    readResult = await reader.read();
    text = new TextDecoder().decode(readResult.value);
    state = JSON.parse(text.split('\n\n').filter(l => l.trim().startsWith('data:'))[0].replace('data:', '').trim());
    assert.strictEqual(state.round.wrongAttempts, 1);
    assert.strictEqual(state.round.activePlayerId, hostId);

    // 7. Finish game: Alice guesses 'A', Bob guesses 'N', Alice guesses 'Y', Bob guesses 'O'
    // Alice guesses 'A' -> ['C', 'A', '_', '_', '_', '_'] -> turn Bob
    await fetch(`http://localhost:${port}/api/rooms/${roomId}/guess`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerId: hostId, letter: 'A' })
    });
    // Bob guesses 'N' -> ['C', 'A', 'N', '_', 'O', 'N'] -> turn Alice (wait, 'N' is in positions 2 and 5)
    await fetch(`http://localhost:${port}/api/rooms/${roomId}/guess`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerId: guestId, letter: 'N' })
    });
    // Alice guesses 'Y' -> ['C', 'A', 'N', 'Y', 'O', 'N'] (except 'O' is still blank) -> turn Bob
    await fetch(`http://localhost:${port}/api/rooms/${roomId}/guess`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerId: hostId, letter: 'Y' })
    });
    // Bob guesses 'O' -> ['C', 'A', 'N', 'Y', 'O', 'N'] -> Bob wins game!
    await fetch(`http://localhost:${port}/api/rooms/${roomId}/guess`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerId: guestId, letter: 'O' })
    });

    // Read win state change
    while (true) {
      readResult = await reader.read();
      text = new TextDecoder().decode(readResult.value);
      const lines = text.split('\n\n').filter(l => l.trim().startsWith('data:'));
      state = JSON.parse(lines[lines.length - 1].replace('data:', '').trim());
      if (state.status === 'finished') {
        break;
      }
    }
    assert.strictEqual(state.status, 'finished');
    assert.strictEqual(state.round.outcome, 'won');
    assert.deepStrictEqual(state.round.puzzle, ['C', 'A', 'N', 'Y', 'O', 'N']);

    // 8. Rematch (starts new game round with 'CANYON' since it is the only word in the mocked list)
    const rematchRes = await fetch(`http://localhost:${port}/api/rooms/${roomId}/rematch`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    });
    assert.strictEqual(rematchRes.status, 200);

    // Read rematch state
    while (true) {
      readResult = await reader.read();
      text = new TextDecoder().decode(readResult.value);
      const lines = text.split('\n\n').filter(l => l.trim().startsWith('data:'));
      state = JSON.parse(lines[lines.length - 1].replace('data:', '').trim());
      if (state.status === 'playing') {
        break;
      }
    }
    assert.strictEqual(state.status, 'playing');
    assert.strictEqual(state.round.wrongAttempts, 0);
    assert.deepStrictEqual(state.round.guessedLetters, []);

    await reader.cancel();
  });

  // Close server
  await new Promise((resolve) => server.close(resolve));
});
