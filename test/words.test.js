import { describe, it, expect } from 'vitest';
import { getWordList } from '../server/words.js';
import { LANGUAGE } from '../shared/models.js';

describe.each([
  ['Dutch', LANGUAGE.DUTCH],
  ['English', LANGUAGE.ENGLISH],
])('curated %s word list', (label, language) => {
  it('offers a generous pool of words', () => {
    expect(getWordList(language).length).toBeGreaterThanOrEqual(100);
  });

  it('contains only lowercase guessable words of playable length', () => {
    for (const word of getWordList(language)) {
      expect(word).toMatch(/^[a-z]{4,12}$/);
    }
  });

  it('contains no duplicate entries', () => {
    const words = getWordList(language);
    expect(new Set(words).size).toBe(words.length);
  });
});

describe('getWordList', () => {
  it('rejects an unsupported language', () => {
    expect(() => getWordList('fr')).toThrow(/language/i);
  });
});
