import { type GameView, type Language, MAX_WRONG, type RoundOutcome } from '@hangman/shared';
import { pickWord, type RandomSource } from './words/wordlists.js';

export interface Round {
  /** Uppercase answer for the current round. */
  word: string;
  /** Every letter guessed so far, in the order it was played. */
  guessed: string[];
  /** Guessed letters that are not in the word. */
  wrong: string[];
  /** Player allowed to make the next guess. */
  activePlayerId: string;
  maxWrong: number;
  outcome: RoundOutcome | null;
}

export type GuessRejection =
  | 'round_over'
  | 'invalid_letter'
  | 'not_your_turn'
  | 'duplicate';

export type GuessResult =
  | { ok: true; round: Round; correct: boolean }
  | { ok: false; reason: GuessRejection };

export function newRound(
  language: Language,
  firstPlayerId: string,
  random: RandomSource = Math.random,
): Round {
  return {
    word: pickWord(language, random),
    guessed: [],
    wrong: [],
    activePlayerId: firstPlayerId,
    maxWrong: MAX_WRONG,
    outcome: null,
  };
}

function normalizeLetter(raw: string): string | null {
  const letter = raw.trim().toUpperCase();
  return /^[A-Z]$/.test(letter) ? letter : null;
}

function isSolved(word: string, guessed: readonly string[]): boolean {
  const revealed = new Set(guessed);
  for (const char of word) {
    if (!revealed.has(char)) return false;
  }
  return true;
}

/**
 * Apply a guess from `playerId`. Any valid, non-duplicate guess — correct or
 * wrong — passes the turn to `otherPlayerId` unless the round ends.
 */
export function applyGuess(
  round: Round,
  playerId: string,
  rawLetter: string,
  otherPlayerId: string,
): GuessResult {
  if (round.outcome !== null) return { ok: false, reason: 'round_over' };

  const letter = normalizeLetter(rawLetter);
  if (letter === null) return { ok: false, reason: 'invalid_letter' };

  if (playerId !== round.activePlayerId) return { ok: false, reason: 'not_your_turn' };

  if (round.guessed.includes(letter)) return { ok: false, reason: 'duplicate' };

  const correct = round.word.includes(letter);
  const guessed = [...round.guessed, letter];
  const wrong = correct ? round.wrong : [...round.wrong, letter];

  let outcome: RoundOutcome | null = null;
  if (isSolved(round.word, guessed)) outcome = 'won';
  else if (wrong.length >= round.maxWrong) outcome = 'lost';

  const next: Round = {
    ...round,
    guessed,
    wrong,
    outcome,
    activePlayerId: outcome === null ? otherPlayerId : round.activePlayerId,
  };
  return { ok: true, round: next, correct };
}

export function toGameView(round: Round): GameView {
  const revealed = new Set(round.guessed);
  const finished = round.outcome !== null;
  return {
    status: finished ? 'finished' : 'playing',
    masked: [...round.word].map((char) => (revealed.has(char) ? char : null)),
    guessedLetters: [...round.guessed].sort(),
    wrongLetters: [...round.wrong].sort(),
    wrongCount: round.wrong.length,
    maxWrong: round.maxWrong,
    activePlayerId: finished ? null : round.activePlayerId,
    outcome: round.outcome,
    revealedWord: finished ? round.word : null,
  };
}
