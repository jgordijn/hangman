import type { Language } from '$lib/shared/models';
import { ENGLISH_WORDS } from './words/en';
import { DUTCH_WORDS } from './words/nl';

/** Minimum word length for hangman play. */
export const MIN_WORD_LENGTH = 4;
/** Maximum word length for hangman play. */
export const MAX_WORD_LENGTH = 10;

const LETTERS_ONLY = /^[a-z]+$/;

/**
 * Cleans, lowercases, and deduplicates a list of candidate words, keeping
 * only entries that are plain ASCII letters within the length bounds.
 *
 * This is the filter referenced by the `Word lists avoid malformed or
 * unsuitable entries` requirement — anything that isn't a plain lowercase
 * letter-only word of acceptable length is dropped silently.
 */
export function filterWords(candidates: readonly unknown[]): string[] {
	const kept = new Set<string>();
	for (const raw of candidates) {
		if (typeof raw !== 'string') continue;
		const lower = raw.toLowerCase();
		if (lower.length < MIN_WORD_LENGTH || lower.length > MAX_WORD_LENGTH) continue;
		if (!LETTERS_ONLY.test(lower)) continue;
		kept.add(lower);
	}
	return [...kept];
}

// Pre-filter & freeze the curated banks so they are safe to hand out by
// reference and comply with the length/letter invariants at boot time.
const EN = Object.freeze(filterWords(ENGLISH_WORDS));
const NL = Object.freeze(filterWords(DUTCH_WORDS));

/** Returns the frozen curated word list for the given room language. */
export function getWordsForLanguage(language: Language): readonly string[] {
	return language === 'en' ? EN : NL;
}
