import type { Language } from './models.js';
import { enWords } from './words/en.js';
import { nlWords } from './words/nl.js';

/** Inclusive bounds for usable hangman words. */
export const MIN_WORD_LENGTH = 3;
export const MAX_WORD_LENGTH = 14;

/**
 * A word is usable for hangman when it is a plain alphabetic token within the
 * length bounds. This filters out malformed tokens, empty values, multi-word
 * entries, punctuation and diacritics.
 */
export function isValidWord(word: unknown): word is string {
  if (typeof word !== 'string') {
    return false;
  }
  if (word.length < MIN_WORD_LENGTH || word.length > MAX_WORD_LENGTH) {
    return false;
  }
  return /^[a-z]+$/i.test(word);
}

const RAW_LISTS: Record<Language, string[]> = {
  en: enWords,
  nl: nlWords,
};

/**
 * Returns the curated word list for a language: validated, uppercased and
 * de-duplicated so the same word is never picked through two spellings.
 */
export function getWordList(language: Language): string[] {
  const seen = new Set<string>();
  for (const word of RAW_LISTS[language]) {
    if (isValidWord(word)) {
      seen.add(word.toUpperCase());
    }
  }
  return [...seen];
}

/** Picks one word from a list using the provided random source `[0, 1)`. */
export function pickWord(words: string[], random: () => number): string {
  if (words.length === 0) {
    throw new Error('Cannot pick a word: no words available');
  }
  const index = Math.floor(random() * words.length);
  return words[index];
}

/** Selects a random valid word for the given language. */
export function selectWord(
  language: Language,
  random: () => number = Math.random,
): string {
  return pickWord(getWordList(language), random);
}
