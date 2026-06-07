import type { RandomSource } from './words/wordlists.js';

/** Unambiguous characters for room codes (no O/0/I/1 lookalikes). */
const ROOM_ID_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ROOM_ID_LENGTH = 4;

export function createRoomId(random: RandomSource = Math.random): string {
  let id = '';
  for (let i = 0; i < ROOM_ID_LENGTH; i++) {
    id += ROOM_ID_ALPHABET[Math.floor(random() * ROOM_ID_ALPHABET.length)];
  }
  return id;
}

const FIRST_NAMES = [
  'Dusty',
  'Calamity',
  'Colt',
  'Maverick',
  'Cactus',
  'Lucky',
  'Ranger',
  'Bandit',
  'Sundance',
  'Tumbleweed',
  'Buckshot',
  'Rowdy',
];

const LAST_NAMES = [
  'McGraw',
  'Diggs',
  'Calhoun',
  'Boone',
  'Rivers',
  'Sawyer',
  'Hawkins',
  'Stone',
  'Walker',
  'Doolin',
];

export function createPlayerName(random: RandomSource = Math.random): string {
  const first = FIRST_NAMES[Math.floor(random() * FIRST_NAMES.length)];
  const last = LAST_NAMES[Math.floor(random() * LAST_NAMES.length)];
  return `${first} ${last}`;
}
