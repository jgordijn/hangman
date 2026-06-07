import { describe, expect, it } from 'vitest';
import { sanitizeWords, wordsFor, pickWord } from '../src/words/wordlists.js';

describe('sanitizeWords', () => {
  it('drops malformed, empty, and out-of-range entries', () => {
    const result = sanitizeWords([
      'apple',
      '  saloon  ',
      'a',
      '',
      'two words',
      'hi-there',
      'number1',
      'verylongunsuitableword',
      'CASTLE',
    ]);
    expect(result).toEqual(['apple', 'saloon', 'castle']);
  });

  it('removes duplicates case-insensitively', () => {
    expect(sanitizeWords(['apple', 'Apple', 'APPLE'])).toEqual(['apple']);
  });
});

describe('word banks', () => {
  it('contains only sanitized words for each language', () => {
    for (const language of ['en', 'nl'] as const) {
      const bank = wordsFor(language);
      expect(bank.length).toBeGreaterThan(20);
      for (const word of bank) {
        expect(word).toMatch(/^[a-z]{4,12}$/);
      }
    }
  });
});

describe('pickWord', () => {
  it('returns an uppercase word from the language bank', () => {
    const word = pickWord('en', () => 0);
    expect(word).toBe(word.toUpperCase());
    expect(wordsFor('en')).toContain(word.toLowerCase());
  });

  it('uses the random source to choose the entry', () => {
    const bank = wordsFor('nl');
    const last = pickWord('nl', () => 0.999999);
    expect(last.toLowerCase()).toBe(bank[bank.length - 1]);
  });
});
