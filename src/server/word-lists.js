const RAW_WORD_LISTS = Object.freeze({
  english: [
    'saloon',
    'cactus',
    'prairie',
    'sunset',
    'lantern',
    'sheriff',
    'bonnet',
    'mustang',
    'dust storm',
    '',
  ],
  dutch: [
    'fiets',
    'water',
    'stad',
    'kamer',
    'bloem',
    'vriend',
    'winkel',
    'kaars',
    '123',
    ' ',
  ],
});

export function sanitizeWordEntry(entry) {
  const normalized = String(entry ?? '').trim().toLowerCase();
  if (!normalized) {
    return null;
  }

  return /^[\p{Letter}]{3,}$/u.test(normalized) ? normalized : null;
}

export const WORD_LISTS = Object.freeze(
  Object.fromEntries(
    Object.entries(RAW_WORD_LISTS).map(([language, words]) => [
      language,
      words.map(sanitizeWordEntry).filter(Boolean),
    ]),
  ),
);

export function getWordList(language, wordLists = WORD_LISTS) {
  return wordLists[language] ?? [];
}

export function pickWord(language, options = {}) {
  const wordLists = options.wordLists ?? WORD_LISTS;
  const random = options.random ?? Math.random;
  const words = getWordList(language, wordLists);

  if (words.length === 0) {
    throw new Error(`missing_word_list:${language}`);
  }

  const index = Math.min(words.length - 1, Math.floor(random() * words.length));
  return words[index];
}
