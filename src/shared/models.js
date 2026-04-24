export const ROOM_VISIBILITIES = Object.freeze(['public', 'private']);
export const ROOM_LANGUAGES = Object.freeze(['english', 'dutch']);
export const ROOM_STATUSES = Object.freeze(['waiting', 'playing', 'finished']);
export const GAME_RESULTS = Object.freeze({
  inProgress: 'in_progress',
  won: 'won',
  lost: 'lost',
});
export const MAX_PLAYERS = 2;
export const MAX_WRONG_GUESSES = 6;

export function isSupportedVisibility(value) {
  return ROOM_VISIBILITIES.includes(value);
}

export function isSupportedLanguage(value) {
  return ROOM_LANGUAGES.includes(value);
}

export function normalizeGuess(value) {
  const normalized = String(value ?? '').trim().toLowerCase();
  return /^\p{Letter}$/u.test(normalized) ? normalized : null;
}

export function createPlayerModel({ id, seat }) {
  return {
    id,
    seat,
    label: `Cowpoke ${seat}`,
  };
}

export function createRoundModel({ word, activePlayerId }) {
  return {
    word,
    guessedLetters: [],
    wrongLetters: [],
    activePlayerId,
    result: GAME_RESULTS.inProgress,
    lastGuess: null,
  };
}

export function createRoomModel({
  id,
  visibility,
  language,
  players,
  round,
  shareUrl,
  status,
}) {
  return {
    id,
    visibility,
    language,
    players,
    round,
    shareUrl,
    status,
  };
}

export function maskWord(word, guessedLetters) {
  const guessedSet = new Set(guessedLetters);
  return [...word].map((letter) => (guessedSet.has(letter) ? letter : '_'));
}
