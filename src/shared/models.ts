/**
 * Shared domain models used by both the browser client and the Node server.
 *
 * The server is authoritative for all of this state; the client renders the
 * views it receives and sends player actions back. To avoid leaking the secret
 * word, the internal {@link Round} (which contains `word`) never crosses the
 * wire — clients only ever see the derived {@link GameView}.
 */

export const LANGUAGES = ['nl', 'en'] as const;
export type Language = (typeof LANGUAGES)[number];

export const VISIBILITIES = ['public', 'private'] as const;
export type Visibility = (typeof VISIBILITIES)[number];

export const ROOM_STATUSES = ['waiting', 'playing', 'finished'] as const;
export type RoomStatus = (typeof ROOM_STATUSES)[number];

export type RoundStatus = 'playing' | 'won' | 'lost';

/** Maximum number of players allowed in a single room. */
export const MAX_PLAYERS = 2;

/** Wrong guesses allowed before the hangman round is lost. */
export const MAX_WRONG_GUESSES = 6;

export interface Player {
  id: string;
  name: string;
}

/**
 * Server-internal round state. Holds the secret `word`; never serialized to
 * clients directly.
 */
export interface Round {
  word: string;
  guessedLetters: string[];
  wrongLetters: string[];
  status: RoundStatus;
}

/** Server-internal room state owning the full lifecycle and round. */
export interface Room {
  id: string;
  visibility: Visibility;
  language: Language;
  status: RoomStatus;
  players: Player[];
  hostId: string;
  round: Round | null;
  /** Id of the player whose turn it is to guess, when a round is active. */
  activePlayerId: string | null;
  createdAt: number;
}

/**
 * Public, client-safe view of the active round. The word is masked: revealed
 * letters appear in place, unguessed positions are `null`.
 */
export interface GameView {
  maskedWord: (string | null)[];
  guessedLetters: string[];
  wrongLetters: string[];
  wrongCount: number;
  maxWrong: number;
  status: RoundStatus;
}

/** Public, client-safe view of a room. */
export interface RoomView {
  id: string;
  visibility: Visibility;
  language: Language;
  status: RoomStatus;
  players: Player[];
  hostId: string;
  activePlayerId: string | null;
  game: GameView | null;
}

/** Summary entry shown in the public lobby listing. */
export interface LobbyRoomSummary {
  id: string;
  language: Language;
  playerCount: number;
}

export function isLanguage(value: unknown): value is Language {
  return typeof value === 'string' && (LANGUAGES as readonly string[]).includes(value);
}

export function isVisibility(value: unknown): value is Visibility {
  return (
    typeof value === 'string' && (VISIBILITIES as readonly string[]).includes(value)
  );
}
