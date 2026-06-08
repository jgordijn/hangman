import { describe, it, expect } from 'vitest';
import {
  isValidWord,
  getWordList,
  pickWord,
  selectWord,
  MIN_WORD_LENGTH,
  MAX_WORD_LENGTH,
} from '../../src/shared/words.js';

describe('isValidWord', () => {
  it('accepts curated alphabetic words within the length bounds', () => {
    expect(isValidWord('cactus')).toBe(true);
    expect(isValidWord('SALOON')).toBe(true);
  });

  it('rejects empty, whitespace and non-string values', () => {
    expect(isValidWord('')).toBe(false);
    expect(isValidWord('   ')).toBe(false);
    expect(isValidWord(undefined as unknown as string)).toBe(false);
    expect(isValidWord(123 as unknown as string)).toBe(false);
  });

  it('rejects words with non-letter characters', () => {
    expect(isValidWord('two words')).toBe(false);
    expect(isValidWord('hi-there')).toBe(false);
    expect(isValidWord('café')).toBe(false);
    expect(isValidWord('abc1')).toBe(false);
  });

  it('rejects words that are too short or too long', () => {
    expect(isValidWord('a'.repeat(MIN_WORD_LENGTH - 1))).toBe(false);
    expect(isValidWord('a'.repeat(MAX_WORD_LENGTH + 1))).toBe(false);
    expect(isValidWord('a'.repeat(MIN_WORD_LENGTH))).toBe(true);
    expect(isValidWord('a'.repeat(MAX_WORD_LENGTH))).toBe(true);
  });
});

describe('getWordList', () => {
  it('returns curated, uppercased, valid, de-duplicated words for each language', () => {
    for (const lang of ['nl', 'en'] as const) {
      const list = getWordList(lang);
      expect(list.length).toBeGreaterThan(20);
      expect(list).toEqual(list.map((w) => w.toUpperCase()));
      expect(list.every(isValidWord)).toBe(true);
      expect(new Set(list).size).toBe(list.length);
    }
  });

  it('returns different word sets for Dutch and English', () => {
    expect(getWordList('nl')).not.toEqual(getWordList('en'));
  });
});

describe('pickWord', () => {
  it('selects a word deterministically from the random source', () => {
    const words = ['ALPHA', 'BRAVO', 'CHARLIE'];
    expect(pickWord(words, () => 0)).toBe('ALPHA');
    expect(pickWord(words, () => 0.99)).toBe('CHARLIE');
  });

  it('throws when there are no words to pick from', () => {
    expect(() => pickWord([], () => 0)).toThrow(/no words/i);
  });
});

describe('selectWord', () => {
  it('selects a valid word from the requested language list', () => {
    const word = selectWord('en', () => 0);
    expect(word).toBe(getWordList('en')[0]);
    expect(isValidWord(word)).toBe(true);
  });

  it('uses Math.random by default', () => {
    const word = selectWord('nl');
    expect(getWordList('nl')).toContain(word);
  });
});
