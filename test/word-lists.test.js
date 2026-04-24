import assert from 'node:assert/strict';
import test from 'node:test';

import {
  WORD_LISTS,
  getWordList,
  pickWord,
  sanitizeWordEntry,
} from '../src/server/word-lists.js';

test('sanitizeWordEntry keeps valid words and rejects malformed entries', () => {
  assert.equal(sanitizeWordEntry(' Saloon '), 'saloon');
  assert.equal(sanitizeWordEntry('fiets'), 'fiets');
  assert.equal(sanitizeWordEntry(undefined), null);
  assert.equal(sanitizeWordEntry(''), null);
  assert.equal(sanitizeWordEntry('  '), null);
  assert.equal(sanitizeWordEntry('dust storm'), null);
  assert.equal(sanitizeWordEntry('123'), null);
  assert.equal(sanitizeWordEntry('!'), null);
});

test('word lists are curated, sanitized, and grouped by language', () => {
  assert.ok(WORD_LISTS.english.includes('saloon'));
  assert.ok(WORD_LISTS.dutch.includes('fiets'));
  assert.ok(!WORD_LISTS.english.includes('dust storm'));
  assert.deepEqual(getWordList('english'), WORD_LISTS.english);
  assert.deepEqual(getWordList('english', { english: ['mesa'] }), ['mesa']);
});

test('pickWord selects a deterministic word from the requested language', () => {
  const englishWord = pickWord('english', {
    wordLists: {
      english: ['saloon', 'cactus', 'prairie'],
      dutch: ['fiets'],
    },
    random: () => 0.5,
  });
  const dutchWord = pickWord('dutch', {
    wordLists: {
      english: ['saloon'],
      dutch: ['fiets', 'stad', 'water'],
    },
    random: () => 0.99,
  });

  assert.equal(englishWord, 'cactus');
  assert.equal(dutchWord, 'water');
});

test('pickWord throws when no curated list is available for a language', () => {
  assert.deepEqual(getWordList('german'), []);
  assert.throws(() => pickWord('german', { wordLists: {} }), /missing_word_list:german/);
});

test('pickWord can use the default curated word lists and random source', () => {
  const word = pickWord('english');
  assert.ok(WORD_LISTS.english.includes(word));
});
