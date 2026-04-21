const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert');
const { createRoom, joinRoom, setRoomPlaying } = require('../src/rooms');
const { startRound, processGuess, rematch, isValidGuess } = require('../src/game');
const { Visibility, RoomStatus, Language } = require('../src/models');

describe('game', () => {
  beforeEach(() => {
    const { rooms } = require('../src/rooms');
    rooms.clear();
  });

  it('starts a round with a word and sets turn', () => {
    const { room, hostPlayer } = createRoom({ visibility: Visibility.PUBLIC, language: Language.ENGLISH, hostName: 'Alice' });
    joinRoom(room.id, 'Bob');
    const round = startRound(room);
    assert.ok(round.word);
    assert.strictEqual(round.guessedLetters.length, 0);
    assert.strictEqual(round.wrongAttempts, 0);
    assert.strictEqual(round.isComplete, false);
    assert.strictEqual(round.currentTurnPlayerId, hostPlayer.id);
    assert.strictEqual(room.status, RoomStatus.PLAYING);
  });

  it('processGuess reveals correct letter and passes turn', () => {
    const { room, hostPlayer } = createRoom({ visibility: Visibility.PUBLIC, language: Language.ENGLISH, hostName: 'Alice' });
    const { player: guest } = joinRoom(room.id, 'Bob');
    startRound(room);
    const word = room.currentRound.word;
    const firstLetter = word[0];

    const result = processGuess(room, hostPlayer.id, firstLetter);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.isCorrect, true);
    assert.strictEqual(result.isWon, false);
    assert.ok(room.currentRound.guessedLetters.includes(firstLetter));
    assert.strictEqual(room.currentRound.currentTurnPlayerId, guest.id);
  });

  it('processGuess tracks wrong attempts', () => {
    const { room, hostPlayer } = createRoom({ visibility: Visibility.PUBLIC, language: Language.ENGLISH, hostName: 'Alice' });
    joinRoom(room.id, 'Bob');
    startRound(room);

    const result = processGuess(room, hostPlayer.id, 'z');
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.isCorrect, false);
    assert.strictEqual(room.currentRound.wrongAttempts, 1);
  });

  it('processGuess detects win', () => {
    const { room, hostPlayer } = createRoom({ visibility: Visibility.PUBLIC, language: Language.ENGLISH, hostName: 'Alice' });
    joinRoom(room.id, 'Bob');
    startRound(room);
    const word = room.currentRound.word;

    // Guess all unique letters one at a time, alternating turns
    const unique = [...new Set(word.split(''))];
    let turnPlayer = hostPlayer.id;
    for (let i = 0; i < unique.length; i++) {
      const letter = unique[i];
      const result = processGuess(room, turnPlayer, letter);
      if (i < unique.length - 1) {
        assert.strictEqual(result.success, true);
        assert.strictEqual(result.isWon, false);
      }
      turnPlayer = room.currentRound.currentTurnPlayerId;
    }

    assert.strictEqual(room.currentRound.isComplete, true);
    assert.strictEqual(room.currentRound.isWon, true);
    assert.strictEqual(room.status, RoomStatus.FINISHED);
  });

  it('processGuess detects loss after max wrong attempts', () => {
    const { room, hostPlayer } = createRoom({ visibility: Visibility.PUBLIC, language: Language.ENGLISH, hostName: 'Alice' });
    joinRoom(room.id, 'Bob');
    startRound(room);
    const word = room.currentRound.word;

    const wrongLetters = 'zxqjvkw'.split('').filter(l => !word.includes(l));
    let turnPlayer = hostPlayer.id;
    for (let i = 0; i < 6; i++) {
      const result = processGuess(room, turnPlayer, wrongLetters[i]);
      if (i < 5) {
        assert.strictEqual(result.isLost, false);
      }
      turnPlayer = room.currentRound?.currentTurnPlayerId || turnPlayer;
    }

    assert.strictEqual(room.currentRound.isComplete, true);
    assert.strictEqual(room.currentRound.isWon, false);
    assert.strictEqual(room.status, RoomStatus.FINISHED);
  });

  it('rejects duplicate guesses', () => {
    const { room, hostPlayer } = createRoom({ visibility: Visibility.PUBLIC, language: Language.ENGLISH, hostName: 'Alice' });
    joinRoom(room.id, 'Bob');
    startRound(room);

    processGuess(room, hostPlayer.id, 'a');
    const result = processGuess(room, room.currentRound.currentTurnPlayerId, 'a');
    assert.strictEqual(result.success, false);
    assert.ok(result.error.includes('already guessed'));
  });

  it('rejects out-of-turn guesses', () => {
    const { room, hostPlayer } = createRoom({ visibility: Visibility.PUBLIC, language: Language.ENGLISH, hostName: 'Alice' });
    const { player: guest } = joinRoom(room.id, 'Bob');
    startRound(room);

    const result = processGuess(room, guest.id, 'a');
    assert.strictEqual(result.success, false);
    assert.ok(result.error.includes('turn'));
  });

  it('rejects invalid guesses', () => {
    const { room, hostPlayer } = createRoom({ visibility: Visibility.PUBLIC, language: Language.ENGLISH, hostName: 'Alice' });
    joinRoom(room.id, 'Bob');
    startRound(room);

    assert.strictEqual(processGuess(room, hostPlayer.id, '1').success, false);
    assert.strictEqual(processGuess(room, hostPlayer.id, '').success, false);
    assert.strictEqual(processGuess(room, hostPlayer.id, 'ab').success, false);
  });

  it('rematch starts a new round preserving language', () => {
    const { room, hostPlayer } = createRoom({ visibility: Visibility.PUBLIC, language: Language.DUTCH, hostName: 'Alice' });
    joinRoom(room.id, 'Bob');
    startRound(room);
    const oldWord = room.currentRound.word;

    // Finish the round
    const unique = [...new Set(oldWord.split(''))];
    let turnPlayer = hostPlayer.id;
    for (const letter of unique) {
      const res = processGuess(room, turnPlayer, letter);
      turnPlayer = room.currentRound?.currentTurnPlayerId || turnPlayer;
      if (res.isWon) break;
    }

    assert.strictEqual(room.status, RoomStatus.FINISHED);
    rematch(room);
    assert.strictEqual(room.status, RoomStatus.PLAYING);
    assert.ok(room.currentRound.word);
    assert.strictEqual(room.language, Language.DUTCH);
  });

  it('isValidGuess validates correctly', () => {
    const round = { word: 'test', guessedLetters: ['t'], isComplete: false, currentTurnPlayerId: 'p1' };
    assert.strictEqual(isValidGuess(round, 'a', 'p1').valid, true);
    assert.strictEqual(isValidGuess(round, 't', 'p1').valid, false);
    assert.strictEqual(isValidGuess(round, '1', 'p1').valid, false);
    assert.strictEqual(isValidGuess(round, 'ab', 'p1').valid, false);
    assert.strictEqual(isValidGuess(round, 'a', 'p2').valid, false);
    assert.strictEqual(isValidGuess(null, 'a', 'p1').valid, false);
  });
});
