import assert from 'node:assert/strict';
import test from 'node:test';

import { createRoomStore } from '../src/server/room-store.js';
import { WORD_LISTS } from '../src/server/word-lists.js';

function createSequence(values) {
  const queue = [...values];
  return () => {
    assert.notEqual(queue.length, 0, 'sequence exhausted');
    return queue.shift();
  };
}

function createWordPicker(wordsByLanguage) {
  const queues = Object.fromEntries(
    Object.entries(wordsByLanguage).map(([language, words]) => [language, [...words]]),
  );

  return (language) => {
    const queue = queues[language] ?? [];
    assert.notEqual(queue.length, 0, `missing test word for ${language}`);
    return queue.shift();
  };
}

test('createRoom creates a waiting room with a host player and shareable URL', () => {
  const store = createRoomStore({
    baseUrl: 'https://cowboys.example',
    createRoomId: createSequence(['room-1']),
    createPlayerId: createSequence(['player-1']),
    pickWord: createWordPicker({ english: ['saloon'], dutch: ['fiets'] }),
  });

  const created = store.createRoom({ visibility: 'public', language: 'english' });
  const room = store.getRoom('room-1');

  assert.equal(created.roomId, 'room-1');
  assert.equal(created.playerId, 'player-1');
  assert.equal(created.shareUrl, 'https://cowboys.example/room/room-1');
  assert.equal(room.status, 'waiting');
  assert.equal(room.players.length, 1);
  assert.equal(room.language, 'english');
  assert.deepEqual(store.listPublicRooms(), [
    {
      id: 'room-1',
      shareUrl: 'https://cowboys.example/room/room-1',
      language: 'english',
      occupancy: '1/2',
      visibility: 'public',
      status: 'waiting',
    },
  ]);
});

test('joinRoom starts a round and enforces the two-player limit', () => {
  const store = createRoomStore({
    baseUrl: 'https://cowboys.example',
    createRoomId: createSequence(['room-1']),
    createPlayerId: createSequence(['player-1', 'player-2', 'player-3']),
    pickWord: createWordPicker({ english: ['saloon'], dutch: ['fiets'] }),
  });

  store.createRoom({ visibility: 'public', language: 'english' });
  const joined = store.joinRoom('room-1');
  const room = store.getRoom('room-1');

  assert.equal(joined.playerId, 'player-2');
  assert.equal(room.status, 'playing');
  assert.equal(room.players.length, 2);
  assert.equal(room.round.word, 'saloon');
  assert.equal(room.round.activePlayerId, 'player-1');
  assert.deepEqual(store.listPublicRooms(), []);
  assert.throws(() => store.joinRoom('room-1'), /room_unavailable/);
});

test('joinRandomRoom picks an eligible public room and ignores private rooms', () => {
  const store = createRoomStore({
    baseUrl: 'https://cowboys.example',
    createRoomId: createSequence(['room-public', 'room-private']),
    createPlayerId: createSequence(['host-1', 'host-2', 'guest-1']),
    pickWord: createWordPicker({ english: ['saloon'], dutch: ['fiets'] }),
  });

  store.createRoom({ visibility: 'public', language: 'english' });
  store.createRoom({ visibility: 'private', language: 'dutch' });

  const joined = store.joinRandomRoom();

  assert.equal(joined.roomId, 'room-public');
  assert.equal(store.getRoom('room-public').players.length, 2);
  assert.throws(() => store.joinRandomRoom(), /no_public_rooms/);
});

test('guess processing alternates turns, rejects duplicates and out-of-turn guesses, and tracks progress', () => {
  const store = createRoomStore({
    baseUrl: 'https://cowboys.example',
    createRoomId: createSequence(['room-1']),
    createPlayerId: createSequence(['player-1', 'player-2']),
    pickWord: createWordPicker({ english: ['saloon'], dutch: ['fiets'] }),
  });

  store.createRoom({ visibility: 'public', language: 'english' });
  store.joinRoom('room-1');

  const firstGuess = store.submitGuess({ roomId: 'room-1', playerId: 'player-1', letter: 's' });
  assert.equal(firstGuess.outcome, 'correct');
  assert.equal(store.getRoom('room-1').round.activePlayerId, 'player-2');

  assert.throws(
    () => store.submitGuess({ roomId: 'room-1', playerId: 'player-1', letter: 'a' }),
    /out_of_turn/,
  );

  const duplicateGuess = () => store.submitGuess({ roomId: 'room-1', playerId: 'player-2', letter: 's' });
  assert.throws(duplicateGuess, /duplicate_guess/);
  assert.equal(store.getRoom('room-1').round.activePlayerId, 'player-2');

  const wrongGuess = store.submitGuess({ roomId: 'room-1', playerId: 'player-2', letter: 'z' });
  assert.equal(wrongGuess.outcome, 'wrong');
  assert.deepEqual(store.getRoom('room-1').round.wrongLetters, ['z']);
  assert.equal(store.getRoom('room-1').round.activePlayerId, 'player-1');
});

test('finishing a round supports rematches that preserve the room language', () => {
  const store = createRoomStore({
    baseUrl: 'https://cowboys.example',
    createRoomId: createSequence(['room-1']),
    createPlayerId: createSequence(['player-1', 'player-2']),
    pickWord: createWordPicker({ english: ['saloon', 'cactus'], dutch: ['fiets'] }),
  });

  store.createRoom({ visibility: 'public', language: 'english' });
  store.joinRoom('room-1');

  store.submitGuess({ roomId: 'room-1', playerId: 'player-1', letter: 's' });
  store.submitGuess({ roomId: 'room-1', playerId: 'player-2', letter: 'a' });
  store.submitGuess({ roomId: 'room-1', playerId: 'player-1', letter: 'l' });
  store.submitGuess({ roomId: 'room-1', playerId: 'player-2', letter: 'o' });
  store.submitGuess({ roomId: 'room-1', playerId: 'player-1', letter: 'u' });
  const winningGuess = store.submitGuess({ roomId: 'room-1', playerId: 'player-2', letter: 'n' });

  assert.equal(winningGuess.outcome, 'won');
  assert.equal(store.getRoom('room-1').status, 'finished');
  assert.equal(store.getRoom('room-1').round.result, 'won');

  store.startRematch({ roomId: 'room-1' });

  assert.equal(store.getRoom('room-1').status, 'playing');
  assert.equal(store.getRoom('room-1').language, 'english');
  assert.equal(store.getRoom('room-1').round.word, 'cactus');
});

test('leaveRoom reopens a room when one player remains and deletes it when everyone leaves', () => {
  const store = createRoomStore({
    baseUrl: 'https://cowboys.example',
    createRoomId: createSequence(['room-1']),
    createPlayerId: createSequence(['player-1', 'player-2']),
    pickWord: createWordPicker({ english: ['saloon', 'cactus'], dutch: ['fiets'] }),
  });

  store.createRoom({ visibility: 'public', language: 'english' });
  store.joinRoom('room-1');

  store.leaveRoom({ roomId: 'room-1', playerId: 'player-2' });
  assert.equal(store.getRoom('room-1').status, 'waiting');
  assert.equal(store.getRoom('room-1').players.length, 1);
  assert.equal(store.listPublicRooms()[0].occupancy, '1/2');

  store.leaveRoom({ roomId: 'room-1', playerId: 'player-1' });
  assert.equal(store.getRoom('room-1'), null);
});

test('lobby and room subscribers receive updates for lifecycle events', () => {
  const store = createRoomStore({
    baseUrl: 'https://cowboys.example',
    createRoomId: createSequence(['room-1']),
    createPlayerId: createSequence(['player-1', 'player-2']),
    pickWord: createWordPicker({ english: ['saloon'], dutch: ['fiets'] }),
  });

  const lobbyEvents = [];
  const roomEvents = [];

  const unsubscribeLobby = store.subscribeLobby((event) => lobbyEvents.push(event.type));
  store.createRoom({ visibility: 'public', language: 'english' });
  const unsubscribeRoom = store.subscribeRoom('room-1', (event) => roomEvents.push(event.type));
  store.joinRoom('room-1');
  store.leaveRoom({ roomId: 'room-1', playerId: 'player-2' });

  unsubscribeRoom();
  unsubscribeLobby();

  assert.deepEqual(lobbyEvents, ['room_created', 'room_joined', 'room_left']);
  assert.deepEqual(roomEvents, ['room_joined', 'room_left']);
});

test('store validates room options and missing rooms', () => {
  const store = createRoomStore({
    baseUrl: 'https://cowboys.example',
    createRoomId: createSequence(['room-1']),
    createPlayerId: createSequence(['player-1']),
    pickWord: createWordPicker({ english: ['saloon'], dutch: ['fiets'] }),
  });

  assert.throws(
    () => store.createRoom({ visibility: 'secret', language: 'english' }),
    /invalid_room_options/,
  );
  assert.throws(() => store.joinRoom('missing-room'), /room_not_found/);
  assert.throws(() => store.leaveRoom({ roomId: 'missing-room', playerId: 'nobody' }), /room_not_found/);
});

test('store reports inactive rounds, invalid guesses, loss outcomes, and masked words', () => {
  const store = createRoomStore({
    baseUrl: 'https://cowboys.example',
    createRoomId: createSequence(['room-1']),
    createPlayerId: createSequence(['player-1', 'player-2']),
    pickWord: createWordPicker({ english: ['saloon'], dutch: ['fiets'] }),
  });

  store.createRoom({ visibility: 'public', language: 'english' });

  assert.deepEqual(store.formatMaskedWord('room-1'), []);
  assert.throws(
    () => store.submitGuess({ roomId: 'room-1', playerId: 'player-1', letter: 's' }),
    /round_not_active/,
  );

  store.joinRoom('room-1');
  assert.deepEqual(store.formatMaskedWord('room-1'), ['_', '_', '_', '_', '_', '_']);
  assert.throws(
    () => store.submitGuess({ roomId: 'room-1', playerId: 'player-1', letter: 'ab' }),
    /invalid_guess/,
  );

  store.submitGuess({ roomId: 'room-1', playerId: 'player-1', letter: 'x' });
  store.submitGuess({ roomId: 'room-1', playerId: 'player-2', letter: 'y' });
  store.submitGuess({ roomId: 'room-1', playerId: 'player-1', letter: 'z' });
  store.submitGuess({ roomId: 'room-1', playerId: 'player-2', letter: 'b' });
  store.submitGuess({ roomId: 'room-1', playerId: 'player-1', letter: 'c' });
  const losingGuess = store.submitGuess({ roomId: 'room-1', playerId: 'player-2', letter: 'd' });

  assert.equal(losingGuess.outcome, 'lost');
  assert.equal(store.getRoom('room-1').status, 'finished');
  assert.equal(store.getRoom('room-1').round.result, 'lost');
  assert.throws(() => store.startRematch({ roomId: 'missing-room' }), /room_not_found/);
  assert.equal(store.isPlayerInRoom('room-1', 'player-1'), true);
  assert.equal(store.isPlayerInRoom('room-1', 'stranger'), false);
});

test('store can rely on its default identifiers, base URL, and word picker', () => {
  const store = createRoomStore();
  const created = store.createRoom({ visibility: 'public', language: 'english' });
  const joined = store.joinRoom(created.roomId);
  const room = store.getRoom(created.roomId);

  assert.match(created.shareUrl, /^http:\/\/localhost:3000\/room\//);
  assert.ok(created.playerId);
  assert.ok(joined.playerId);
  assert.ok(WORD_LISTS.english.includes(room.round.word));
  assert.equal(store.isPlayerInRoom('missing-room', created.playerId), false);
});

test('store rejects rematches before a round ends and keeps subscriber hubs until they are unsubscribed', () => {
  const store = createRoomStore({
    baseUrl: 'https://cowboys.example',
    createRoomId: createSequence(['room-1']),
    createPlayerId: createSequence(['player-1', 'player-2']),
    pickWord: createWordPicker({ english: ['saloon'], dutch: ['fiets'] }),
  });

  store.createRoom({ visibility: 'public', language: 'english' });
  store.joinRoom('room-1');
  const unsubscribe = store.subscribeRoom('room-1', () => {});

  assert.throws(() => store.startRematch({ roomId: 'room-1' }), /rematch_unavailable/);

  store.leaveRoom({ roomId: 'room-1', playerId: 'player-2' });
  store.leaveRoom({ roomId: 'room-1', playerId: 'player-1' });
  unsubscribe();
});

test('store covers secondary validation branches for room options, joins, guesses, and rematches', () => {
  const store = createRoomStore({
    baseUrl: 'https://cowboys.example',
    createRoomId: createSequence(['room-1', 'room-2', 'room-3', 'room-4']),
    createPlayerId: createSequence(['player-1', 'player-2', 'player-3', 'player-4', 'player-5', 'player-6']),
    pickWord: createWordPicker({ english: ['saloon', 'cactus', 'prairie'], dutch: ['fiets'] }),
  });

  assert.throws(
    () => store.createRoom({ visibility: 'public', language: 'german' }),
    /invalid_room_options/,
  );

  store.createRoom({ visibility: 'public', language: 'english' });
  store.getRoom('room-1').status = 'finished';
  assert.throws(() => store.joinRoom('room-1'), /room_unavailable/);

  const createdSecondRoom = store.createRoom({ visibility: 'public', language: 'english' });
  const joinedSecondRoom = store.joinRoom('room-2');
  store.submitGuess({ roomId: 'room-2', playerId: createdSecondRoom.playerId, letter: 's' });
  store.submitGuess({ roomId: 'room-2', playerId: joinedSecondRoom.playerId, letter: 'z' });
  assert.throws(
    () => store.submitGuess({ roomId: 'room-2', playerId: createdSecondRoom.playerId, letter: 'z' }),
    /duplicate_guess/,
  );

  store.createRoom({ visibility: 'public', language: 'english' });
  store.getRoom('room-3').status = 'playing';
  assert.throws(
    () => store.submitGuess({ roomId: 'room-3', playerId: 'player-4', letter: 'x' }),
    /round_not_active/,
  );

  store.createRoom({ visibility: 'public', language: 'english' });
  store.joinRoom('room-4');
  store.getRoom('room-4').status = 'finished';
  store.leaveRoom({ roomId: 'room-4', playerId: 'player-5' });
  assert.throws(() => store.startRematch({ roomId: 'room-4' }), /rematch_unavailable/);
});
