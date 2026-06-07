import type { Language } from '@hangman/shared';
import { DUTCH_WORDS } from './nl.js';
import { ENGLISH_WORDS } from './en.js';

const MIN_LENGTH = 4;
const MAX_LENGTH = 12;
const VALID_WORD = /^[a-z]+$/;

/**
 * Keep only entries suitable for general hangman play: lowercase letters only,
 * within a guessable length range, and free of malformed or non-word tokens.
 */
export function sanitizeWords(candidates: readonly string[]): string[] {
  const seen = new Set<string>();
  const valid: string[] = [];
  for (const candidate of candidates) {
    const word = candidate.trim().toLowerCase();
    if (word.length < MIN_LENGTH || word.length > MAX_LENGTH) continue;
    if (!VALID_WORD.test(word)) continue;
    if (seen.has(word)) continue;
    seen.add(word);
    valid.push(word);
  }
  return valid;
}

const WORD_BANKS: Record<Language, string[]> = {
  en: sanitizeWords(ENGLISH_WORDS),
  nl: sanitizeWords(DUTCH_WORDS),
};

export function wordsFor(language: Language): readonly string[] {
  return WORD_BANKS[language];
}

export type RandomSource = () => number;

/** Pick a random sanitized word for the language. The answer is uppercased. */
export function pickWord(language: Language, random: RandomSource = Math.random): string {
  const bank = WORD_BANKS[language];
  const index = Math.floor(random() * bank.length);
  return bank[index].toUpperCase();
}
