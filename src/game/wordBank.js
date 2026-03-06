import { englishWords } from './words/english.js';
import { dutchWords } from './words/dutch.js';

const wordSources = {
  english: englishWords,
  dutch: dutchWords,
};

export function sanitizeWordEntry(word) {
  const sanitized = String(word ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[^a-z]/g, '');

  if (sanitized.length < 3) {
    return null;
  }

  return sanitized;
}

export function getWordList(language) {
  const source = wordSources[language] || wordSources.english;
  return [...new Set(source.map(sanitizeWordEntry).filter(Boolean))];
}

export function pickWord(language, random = Math.random) {
  const words = getWordList(language);

  if (words.length === 0) {
    throw new Error(`No words configured for language: ${language}`);
  }

  const index = Math.floor(random() * words.length);
  return words[index];
}
