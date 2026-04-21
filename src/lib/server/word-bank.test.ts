import { describe, expect, it } from 'vitest';
import {
	filterWords,
	getWordsForLanguage,
	MIN_WORD_LENGTH,
	MAX_WORD_LENGTH
} from './word-bank';

describe('filterWords', () => {
	it('keeps only lowercase ASCII-letter words within the length bounds', () => {
		const result = filterWords(['saloon', 'cow boy', '123', '']);
		expect(result).toEqual(['saloon']);
	});

	it('lowercases words that are otherwise valid', () => {
		expect(filterWords(['SALOON'])).toEqual(['saloon']);
	});

	it('rejects words shorter than MIN_WORD_LENGTH', () => {
		const short = 'a'.repeat(MIN_WORD_LENGTH - 1);
		expect(filterWords([short])).toEqual([]);
	});

	it('rejects words longer than MAX_WORD_LENGTH', () => {
		const long = 'a'.repeat(MAX_WORD_LENGTH + 1);
		expect(filterWords([long])).toEqual([]);
	});

	it('rejects words containing accented or non-ASCII letters', () => {
		expect(filterWords(['café', 'piñata', 'naïve'])).toEqual([]);
	});

	it('deduplicates the resulting list', () => {
		expect(filterWords(['saloon', 'SALOON', 'saloon'])).toEqual(['saloon']);
	});

	it('rejects non-string values', () => {
		const input = ['saloon', 5, null, undefined] as unknown as string[];
		expect(filterWords(input)).toEqual(['saloon']);
	});
});

describe('getWordsForLanguage', () => {
	it('returns a non-empty curated English word list', () => {
		const words = getWordsForLanguage('en');
		expect(words.length).toBeGreaterThanOrEqual(50);
		for (const w of words) {
			expect(w).toMatch(/^[a-z]+$/);
			expect(w.length).toBeGreaterThanOrEqual(MIN_WORD_LENGTH);
			expect(w.length).toBeLessThanOrEqual(MAX_WORD_LENGTH);
		}
	});

	it('returns a non-empty curated Dutch word list', () => {
		const words = getWordsForLanguage('nl');
		expect(words.length).toBeGreaterThanOrEqual(50);
		for (const w of words) {
			expect(w).toMatch(/^[a-z]+$/);
		}
	});

	it('returns a frozen list so callers cannot mutate the bank', () => {
		const words = getWordsForLanguage('en');
		expect(Object.isFrozen(words)).toBe(true);
	});

	it('returns distinct lists per language', () => {
		const en = new Set(getWordsForLanguage('en'));
		const nl = new Set(getWordsForLanguage('nl'));
		// Some overlap is fine but the lists should not be identical.
		expect(en).not.toEqual(nl);
	});
});
