import assert from 'node:assert/strict';
import test from 'node:test';

import {
  GAME_RESULTS,
  MAX_PLAYERS,
  MAX_WRONG_GUESSES,
  ROOM_LANGUAGES,
  ROOM_STATUSES,
  ROOM_VISIBILITIES,
  createPlayerModel,
  createRoomModel,
  createRoundModel,
  isSupportedLanguage,
  isSupportedVisibility,
  maskWord,
  normalizeGuess,
} from '../src/shared/models.js';

test('shared models expose supported game constants', () => {
  assert.deepEqual(ROOM_VISIBILITIES, ['public', 'private']);
  assert.deepEqual(ROOM_LANGUAGES, ['english', 'dutch']);
  assert.deepEqual(ROOM_STATUSES, ['waiting', 'playing', 'finished']);
  assert.deepEqual(GAME_RESULTS, {
    inProgress: 'in_progress',
    won: 'won',
    lost: 'lost',
  });
  assert.equal(MAX_PLAYERS, 2);
  assert.equal(MAX_WRONG_GUESSES, 6);
  assert.equal(isSupportedVisibility('public'), true);
  assert.equal(isSupportedVisibility('secret'), false);
  assert.equal(isSupportedLanguage('dutch'), true);
  assert.equal(isSupportedLanguage('german'), false);
});

test('normalizeGuess trims, lowercases, and rejects invalid guesses', () => {
  assert.equal(normalizeGuess('  S '), 's');
  assert.equal(normalizeGuess('é'), 'é');
  assert.equal(normalizeGuess(''), null);
  assert.equal(normalizeGuess('ab'), null);
  assert.equal(normalizeGuess('7'), null);
  assert.equal(normalizeGuess(undefined), null);
});

test('create round, player, and room models with expected defaults', () => {
  const player = createPlayerModel({ id: 'player-1', seat: 1 });
  const round = createRoundModel({ word: 'saloon', activePlayerId: player.id });
  const room = createRoomModel({
    id: 'room-1',
    visibility: 'public',
    language: 'english',
    players: [player],
    round,
    shareUrl: 'https://example.com/room/room-1',
    status: 'playing',
  });

  assert.deepEqual(player, {
    id: 'player-1',
    seat: 1,
    label: 'Cowpoke 1',
  });
  assert.deepEqual(round, {
    word: 'saloon',
    guessedLetters: [],
    wrongLetters: [],
    activePlayerId: 'player-1',
    result: 'in_progress',
    lastGuess: null,
  });
  assert.equal(room.id, 'room-1');
  assert.equal(room.visibility, 'public');
  assert.equal(room.language, 'english');
  assert.equal(room.status, 'playing');
  assert.equal(room.shareUrl, 'https://example.com/room/room-1');
});

test('maskWord reveals guessed letters and preserves unknown letters as underscores', () => {
  assert.deepEqual(maskWord('saloon', ['s', 'o']), ['s', '_', '_', 'o', 'o', '_']);
  assert.deepEqual(maskWord('fiets', ['f', 'i', 'e', 't', 's']), ['f', 'i', 'e', 't', 's']);
});
