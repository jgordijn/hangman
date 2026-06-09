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

describe('word filtering', () => {
  it('accepts clean lowercase words of playable length', async () => {
    const { isPlayableWord } = await import('../server/words.js');
    expect(isPlayableWord('cactus')).toBe(true);
  });

  it('rejects malformed or unsuitable entries', async () => {
    const { isPlayableWord } = await import('../server/words.js');
    expect(isPlayableWord('')).toBe(false);
    expect(isPlayableWord('   ')).toBe(false);
    expect(isPlayableWord('two words')).toBe(false);
    expect(isPlayableWord('hyphen-ated')).toBe(false);
    expect(isPlayableWord('café')).toBe(false);
    expect(isPlayableWord('UPPER')).toBe(false);
    expect(isPlayableWord('abc')).toBe(false);
    expect(isPlayableWord('a'.repeat(13))).toBe(false);
    expect(isPlayableWord(42)).toBe(false);
  });
});

describe('round word picking', () => {
  it('picks a word from the configured language list', async () => {
    const { createWordPicker } = await import('../server/words.js');
    const pickWord = createWordPicker({ random: () => 0 });
    expect(getWordList('nl')).toContain(pickWord('nl'));
    expect(getWordList('en')).toContain(pickWord('en'));
  });

  it('never picks entries that fail the playability filter', async () => {
    const { createWordPicker } = await import('../server/words.js');
    const pickWord = createWordPicker({
      lists: { en: ['BAD', '', 'two words', 'saloon'] },
      random: () => 0,
    });
    expect(pickWord('en')).toBe('saloon');
  });

  it('spreads picks across the list using the injected randomness', async () => {
    const { createWordPicker } = await import('../server/words.js');
    const pickWord = createWordPicker({ lists: { en: ['alpha', 'bravo'] }, random: () => 0.9 });
    expect(pickWord('en')).toBe('bravo');
  });

  it('fails loudly when a list has no playable words left', async () => {
    const { createWordPicker } = await import('../server/words.js');
    const pickWord = createWordPicker({ lists: { en: ['!!'] } });
    expect(() => pickWord('en')).toThrow(/playable/i);
  });
});
