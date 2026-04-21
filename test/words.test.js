const { describe, it } = require('node:test');
const assert = require('node:assert');
const { getRandomWord, isValidWord, DUTCH_WORDS, ENGLISH_WORDS } = require('../src/words');
const { Language } = require('../src/models');

describe('words', () => {
  it('returns a valid Dutch word', () => {
    const word = getRandomWord(Language.DUTCH);
    assert.strictEqual(typeof word, 'string');
    assert.ok(word.length >= 3);
    assert.ok(/^[a-z]+$/.test(word));
    assert.ok(DUTCH_WORDS.includes(word));
  });

  it('returns a valid English word', () => {
    const word = getRandomWord(Language.ENGLISH);
    assert.strictEqual(typeof word, 'string');
    assert.ok(word.length >= 3);
    assert.ok(/^[a-z]+$/.test(word));
    assert.ok(ENGLISH_WORDS.includes(word));
  });

  it('throws for unknown language', () => {
    assert.throws(() => getRandomWord('unknown'), /No valid words available/);
  });

  it('isValidWord rejects invalid inputs', () => {
    assert.strictEqual(isValidWord(''), false);
    assert.strictEqual(isValidWord(null), false);
    assert.strictEqual(isValidWord('ab'), false);
    assert.strictEqual(isValidWord('hello-world'), false);
    assert.strictEqual(isValidWord('test123'), false);
    assert.strictEqual(isValidWord('valid'), true);
  });
});
