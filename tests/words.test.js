'use strict';

const test = require('node:test');
const assert = require('node:assert');

test('Word lists and validation', (t) => {
  const { WORD_LISTS, isValidWord, getRandomWord } = require('../src/words.js');
  
  t.test('isValidWord validation rules', () => {
    // Valid words
    assert.strictEqual(isValidWord('HANGMAN'), true);
    assert.strictEqual(isValidWord('saloon'), true); // lowercase is normalized or handled
    assert.strictEqual(isValidWord('sheriff'), true);
    
    // Invalid words
    assert.strictEqual(isValidWord(''), false); // empty
    assert.strictEqual(isValidWord('a'), false); // too short
    assert.strictEqual(isValidWord('no'), false); // too short
    assert.strictEqual(isValidWord('cow boy'), false); // contains space
    assert.strictEqual(isValidWord('outlaw-dalton'), false); // contains hyphen
    assert.strictEqual(isValidWord('dalton123'), false); // contains numbers
    assert.strictEqual(isValidWord(null), false); // non-string
    assert.strictEqual(isValidWord(undefined), false); // non-string
  });

  t.test('getRandomWord returns a valid uppercase word', () => {
    const enWord = getRandomWord('en');
    assert.strictEqual(typeof enWord, 'string');
    assert.ok(enWord.length >= 3);
    assert.strictEqual(enWord, enWord.toUpperCase());
    assert.ok(isValidWord(enWord));
    
    const nlWord = getRandomWord('nl');
    assert.strictEqual(typeof nlWord, 'string');
    assert.ok(nlWord.length >= 3);
    assert.strictEqual(nlWord, nlWord.toUpperCase());
    assert.ok(isValidWord(nlWord));
  });

  t.test('getRandomWord falls back to English for unknown language', () => {
    const word = getRandomWord('fr');
    assert.strictEqual(typeof word, 'string');
    assert.ok(isValidWord(word));
  });

  t.test('getRandomWord safe fallback when list is empty', () => {
    const originalEnList = [...WORD_LISTS.en];
    try {
      WORD_LISTS.en = [];
      const word = getRandomWord('en');
      assert.strictEqual(word, 'HANGMAN');
    } finally {
      WORD_LISTS.en = originalEnList;
    }
  });
});

