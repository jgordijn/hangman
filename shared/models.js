export const VISIBILITY = { PUBLIC: 'public', PRIVATE: 'private' };
export const LANGUAGE = { DUTCH: 'nl', ENGLISH: 'en' };
export const ROOM_STATUS = { WAITING: 'waiting', PLAYING: 'playing', FINISHED: 'finished' };
export const ROUND_OUTCOME = { WON: 'won', LOST: 'lost' };
export const MAX_WRONG_GUESSES = 6;
export const MAX_PLAYERS = 2;

export function isValidVisibility(value) {
  return Object.values(VISIBILITY).includes(value);
}

export function isValidLanguage(value) {
  return Object.values(LANGUAGE).includes(value);
}

export function maskWord(word, guessedLetters) {
  return [...word].map((letter) => (guessedLetters.includes(letter) ? letter : null));
}

export function roomUrl(baseUrl, roomId) {
  return `${baseUrl}/room/${roomId}`;
}
