export type Language = 'nl' | 'en';

export type Visibility = 'public' | 'private';

export type RoomStatus = 'waiting' | 'playing' | 'finished';

export type RoundOutcome = 'won' | 'lost';

/** Maximum wrong guesses before the outlaw is fully hanged and the round is lost. */
export const MAX_WRONG = 6;

/** A player as seen by anyone in the room. No private data. */
export interface PublicPlayer {
  id: string;
  name: string;
  connected: boolean;
}

/** The shared game state of the current round, masked for in-progress words. */
export interface GameView {
  status: 'playing' | 'finished';
  /** The answer with unguessed letters shown as null, e.g. ['C', null, 'C', null, null]. */
  masked: (string | null)[];
  guessedLetters: string[];
  wrongLetters: string[];
  wrongCount: number;
  maxWrong: number;
  /** Id of the player allowed to guess next, or null when the round is finished. */
  activePlayerId: string | null;
  outcome: RoundOutcome | null;
  /** The full answer, only revealed once the round is finished. */
  revealedWord: string | null;
}

/** Full room state delivered to a player inside the room. */
export interface RoomView {
  id: string;
  visibility: Visibility;
  language: Language;
  status: RoomStatus;
  players: PublicPlayer[];
  hostId: string;
  /** Direct shareable URL for this room. */
  url: string;
  /** The id of the player this view is addressed to. */
  you: string;
  game: GameView | null;
}

/** Compact room description shown in the public lobby. */
export interface PublicRoomSummary {
  id: string;
  language: Language;
  playerCount: number;
  maxPlayers: number;
  url: string;
}

export const MAX_PLAYERS_PER_ROOM = 2;
