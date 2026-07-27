/** Supported gameplay languages. */
export const LANGUAGES = ["nl", "en"] as const;
export type Language = (typeof LANGUAGES)[number];

/** Room visibility options. */
export const VISIBILITIES = ["public", "private"] as const;
export type Visibility = (typeof VISIBILITIES)[number];

/** Room lifecycle states. */
export type RoomStatus = "waiting" | "playing" | "finished";

/** Outcome of the current round. */
export type RoundStatus = "playing" | "won" | "lost";

/** Maximum number of wrong attempts before the round is lost. */
export const MAX_WRONG_ATTEMPTS = 6;

export interface Player {
  id: string;
  name: string;
  connected: boolean;
}

/** Server-side round state, including the secret word. */
export interface Round {
  word: string;
  guessedLetters: string[];
  wrongLetters: string[];
  status: RoundStatus;
  activePlayerId: string | null;
}

/** Server-side room state. */
export interface Room {
  id: string;
  visibility: Visibility;
  language: Language;
  status: RoomStatus;
  players: Player[];
  round: Round | null;
  createdAt: number;
}

/** Public projection of a room safe to send to clients. */
export interface RoomView {
  id: string;
  visibility: Visibility;
  language: Language;
  status: RoomStatus;
  players: Player[];
  round: RoundView | null;
  url: string;
}

/** Public projection of a round (the secret word is hidden while playing). */
export interface RoundView {
  masked: string;
  word: string | null;
  guessedLetters: string[];
  wrongLetters: string[];
  wrongCount: number;
  maxWrongAttempts: number;
  status: RoundStatus;
  activePlayerId: string | null;
}

/** Summary of a public waiting room for the lobby listing. */
export interface LobbyRoom {
  id: string;
  language: Language;
  playerCount: number;
  url: string;
}

/**
 * Produce a masked representation of a word, revealing only guessed letters.
 * Comparison is case-insensitive and the result is lower-cased.
 */
export function maskWord(word: string, guessedLetters: string[]): string {
  const guessed = new Set(guessedLetters.map((letter) => letter.toLowerCase()));
  return word
    .toLowerCase()
    .split("")
    .map((letter) => (guessed.has(letter) ? letter : "_"))
    .join("");
}

export function isLanguage(value: unknown): value is Language {
  return typeof value === "string" && (LANGUAGES as readonly string[]).includes(value);
}

export function isVisibility(value: unknown): value is Visibility {
  return typeof value === "string" && (VISIBILITIES as readonly string[]).includes(value);
}
