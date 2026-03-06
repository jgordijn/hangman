export const ROOM_VISIBILITIES = ['public', 'private'];
export const ROOM_LANGUAGES = ['english', 'dutch'];
export const ROOM_STATUSES = ['waiting', 'playing', 'finished'];
export const MAX_PLAYERS = 2;
export const MAX_WRONG_GUESSES = 6;

export function normalizeVisibility(value) {
  return ROOM_VISIBILITIES.includes(value) ? value : 'public';
}

export function normalizeLanguage(value) {
  return ROOM_LANGUAGES.includes(value) ? value : 'english';
}

export function normalizeLetter(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[^a-z]/g, '')
    .slice(0, 1);
}

export function sanitizeName(value, fallback = 'Cowpoke') {
  const cleaned = String(value ?? '')
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/[^\p{L}\p{N} '\-]/gu, '')
    .slice(0, 24);

  return cleaned || fallback;
}

export function slugFromRoomCode(code) {
  return `room-${code.toLowerCase()}`;
}
