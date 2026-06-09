import { LANGUAGE } from '../shared/models.js';
import { WORDS_NL } from './words/nl.js';
import { WORDS_EN } from './words/en.js';

const LISTS = {
  [LANGUAGE.DUTCH]: WORDS_NL,
  [LANGUAGE.ENGLISH]: WORDS_EN,
};

export function getWordList(language) {
  const list = LISTS[language];
  if (!list) {
    throw new Error(`No word list for language "${language}"`);
  }
  return list;
}
