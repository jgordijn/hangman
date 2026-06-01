'use strict';

const test = require('node:test');
const assert = require('node:assert');

test('Player model initialization', () => {
  const { Player } = require('../src/models.js');
  const player = new Player('p1', 'Alice', 'host');
  assert.strictEqual(player.id, 'p1');
  assert.strictEqual(player.name, 'Alice');
  assert.strictEqual(player.role, 'host');
  
  // Test toPublicJSON
  const pub = player.toPublicJSON();
  assert.strictEqual(pub.id, 'p1');
  assert.strictEqual(pub.name, 'Alice');
  assert.strictEqual(pub.role, 'host');
});


test('Round model initialization', () => {
  const { Round } = require('../src/models.js');
  const round = new Round('HANGMAN', 'p1');
  assert.strictEqual(round.word, 'HANGMAN');
  assert.strictEqual(round.activePlayerId, 'p1');
  assert.deepStrictEqual(round.puzzle, ['_', '_', '_', '_', '_', '_', '_']);
  assert.deepStrictEqual(round.guessedLetters, []);
  assert.strictEqual(round.wrongAttempts, 0);
  assert.strictEqual(round.maxWrongAttempts, 6);
  assert.strictEqual(round.outcome, 'playing');
  
  // Test toPublicJSON
  const pub = round.toPublicJSON();
  assert.deepStrictEqual(pub.puzzle, ['_', '_', '_', '_', '_', '_', '_']);
  assert.deepStrictEqual(pub.guessedLetters, []);
  assert.strictEqual(pub.wrongAttempts, 0);
  assert.strictEqual(pub.maxWrongAttempts, 6);
  assert.strictEqual(pub.outcome, 'playing');
  assert.strictEqual(pub.activePlayerId, 'p1');
  assert.strictEqual(pub.word, undefined); // Secret word must not leak
});


test('Round guess processing - correct guess', () => {
  const { Round } = require('../src/models.js');
  const round = new Round('HANGMAN', 'p1');
  
  // Make correct guess
  const result = round.guess('H', 'p1', 'p2');
  assert.strictEqual(result.success, true);
  assert.deepStrictEqual(round.puzzle, ['H', '_', '_', '_', '_', '_', '_']);
  assert.deepStrictEqual(round.guessedLetters, ['H']);
  assert.strictEqual(round.wrongAttempts, 0);
  assert.strictEqual(round.activePlayerId, 'p2'); // Turn alternates
  assert.strictEqual(round.outcome, 'playing');
});

test('Round guess processing - incorrect guess', () => {
  const { Round } = require('../src/models.js');
  const round = new Round('HANGMAN', 'p1');
  
  // Make incorrect guess
  const result = round.guess('X', 'p1', 'p2');
  assert.strictEqual(result.success, true);
  assert.deepStrictEqual(round.puzzle, ['_', '_', '_', '_', '_', '_', '_']);
  assert.deepStrictEqual(round.guessedLetters, ['X']);
  assert.strictEqual(round.wrongAttempts, 1);
  assert.strictEqual(round.activePlayerId, 'p2'); // Turn alternates
  assert.strictEqual(round.outcome, 'playing');
});

test('Round guess processing - duplicate guess', () => {
  const { Round } = require('../src/models.js');
  const round = new Round('HANGMAN', 'p1');
  
  round.guess('H', 'p1', 'p2');
  
  // Try same guess again (out of turn or in turn, duplicate is rejected)
  const result = round.guess('H', 'p2', 'p1');
  assert.strictEqual(result.success, false);
  assert.strictEqual(result.error, 'Letter already guessed');
  assert.strictEqual(round.activePlayerId, 'p2'); // Turn did not change
});

test('Round guess processing - out of turn guess rejected', () => {
  const { Round } = require('../src/models.js');
  const round = new Round('HANGMAN', 'p1');
  
  // p2 tries to guess when it's p1's turn
  const result = round.guess('A', 'p2', 'p1');
  assert.strictEqual(result.success, false);
  assert.strictEqual(result.error, "It's p1's turn");
  assert.strictEqual(round.activePlayerId, 'p1'); // Turn stays p1
});

test('Round guess processing - winning the game', () => {
  const { Round } = require('../src/models.js');
  // 1-letter word for quick win
  const round = new Round('A', 'p1');
  
  const result = round.guess('A', 'p1', 'p2');
  assert.strictEqual(result.success, true);
  assert.strictEqual(round.outcome, 'won');
  assert.deepStrictEqual(round.puzzle, ['A']);
  // Turn does not alternate once the game is won
  assert.strictEqual(round.activePlayerId, 'p1');

  // Verify toPublicJSON exposes word on win
  const pub = round.toPublicJSON();
  assert.strictEqual(pub.word, 'A');
});

test('Round guess processing - losing the game', () => {
  const { Round } = require('../src/models.js');
  const round = new Round('A', 'p1');
  
  let currentPlayer = 'p1';
  let nextPlayer = 'p2';
  
  // Make 6 wrong guesses
  const badLetters = ['B', 'C', 'D', 'E', 'F', 'G'];
  for (let i = 0; i < 6; i++) {
    const result = round.guess(badLetters[i], currentPlayer, nextPlayer);
    assert.strictEqual(result.success, true);
    
    // Swap players for the next turn
    const temp = currentPlayer;
    currentPlayer = nextPlayer;
    nextPlayer = temp;
  }
  
  assert.strictEqual(round.wrongAttempts, 6);
  assert.strictEqual(round.outcome, 'lost');
  // Turn does not alternate once the game is lost
  assert.strictEqual(round.activePlayerId, 'p2');
});


test('Room model initialization and player lifecycle', () => {
  const { Room, Player } = require('../src/models.js');
  const host = new Player('p1', 'Alice', 'host');
  const room = new Room('r123', host, 'public', 'en');
  
  assert.strictEqual(room.id, 'r123');
  assert.strictEqual(room.visibility, 'public');
  assert.strictEqual(room.language, 'en');
  assert.strictEqual(room.status, 'waiting');
  assert.strictEqual(room.players.length, 1);
  assert.strictEqual(room.players[0].name, 'Alice');
  
  // Test toPublicJSON
  const pub = room.toPublicJSON();
  assert.strictEqual(pub.id, 'r123');
  assert.strictEqual(pub.visibility, 'public');
  assert.strictEqual(pub.language, 'en');
  assert.strictEqual(pub.status, 'waiting');
  assert.strictEqual(pub.players.length, 1);
  assert.strictEqual(pub.players[0].name, 'Alice');
  assert.strictEqual(pub.round, null);
  
  // Add second player
  const guest = new Player('p2', 'Bob', 'guest');
  const addResult = room.addPlayer(guest);
  assert.strictEqual(addResult, true);
  assert.strictEqual(room.players.length, 2);
  
  // Try to add third player (should be blocked)
  const intruder = new Player('p3', 'Charlie', 'guest');
  const addResult3 = room.addPlayer(intruder);
  assert.strictEqual(addResult3, false);
  assert.strictEqual(room.players.length, 2);
  
  // Remove player
  room.removePlayer('p2');
  assert.strictEqual(room.players.length, 1);
  assert.strictEqual(room.players[0].id, 'p1');

  // Test startRound
  room.addPlayer(guest);
  room.startRound('SECRET');
  assert.strictEqual(room.status, 'playing');
  assert.ok(room.round);
  assert.strictEqual(room.round.word, 'SECRET');

  const pubAfterStart = room.toPublicJSON();
  assert.strictEqual(pubAfterStart.status, 'playing');
  assert.ok(pubAfterStart.round);
  assert.strictEqual(pubAfterStart.round.word, undefined); // Secret word must not leak
});

