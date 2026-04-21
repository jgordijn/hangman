const { describe, it } = require('node:test');
const assert = require('node:assert');
const { Visibility, RoomStatus, Language, GameConfig } = require('../src/models');

describe('models', () => {
  it('Visibility has correct values', () => {
    assert.strictEqual(Visibility.PUBLIC, 'public');
    assert.strictEqual(Visibility.PRIVATE, 'private');
  });

  it('RoomStatus has correct values', () => {
    assert.strictEqual(RoomStatus.WAITING, 'waiting');
    assert.strictEqual(RoomStatus.PLAYING, 'playing');
    assert.strictEqual(RoomStatus.FINISHED, 'finished');
  });

  it('Language has correct values', () => {
    assert.strictEqual(Language.DUTCH, 'dutch');
    assert.strictEqual(Language.ENGLISH, 'english');
  });

  it('GameConfig has correct values', () => {
    assert.strictEqual(GameConfig.MAX_PLAYERS, 2);
    assert.strictEqual(GameConfig.MAX_WRONG_ATTEMPTS, 6);
  });
});
