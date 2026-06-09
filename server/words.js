import { LANGUAGE } from '../shared/models.js';
import { WORDS_NL } from './words/nl.js';
import { WORDS_EN } from './words/en.js';

const LISTS = {
  [LANGUAGE.DUTCH]: WORDS_NL,
  [LANGUAGE.ENGLISH]: WORDS_EN,
};

export function getWordList(language, lists = LISTS) {
  const list = lists[language];
  if (!list) {
    throw new Error(`No word list for language "${language}"`);
  }
  return list;
}

export function isPlayableWord(word) {
  return typeof word === 'string' && /^[a-z]{4,12}$/.test(word);
}

export function createWordPicker({ lists = LISTS, random = Math.random } = {}) {
  return function pickWord(language) {
    const playable = getWordList(language, lists).filter(isPlayableWord);
    if (playable.length === 0) {
      throw new Error(`No playable words left for language "${language}"`);
    }
    return playable[Math.floor(random() * playable.length)];
  };
}
