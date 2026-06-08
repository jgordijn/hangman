import { MAX_WRONG_GUESSES, type GameView, type Round } from './models.js';

/** The outcome of attempting a single letter guess. */
export type GuessOutcome = 'correct' | 'incorrect' | 'duplicate' | 'invalid';

export interface GuessResolution {
  round: Round;
  outcome: GuessOutcome;
}

/** Creates a fresh round for the given word (normalized to uppercase). */
export function createRound(word: string): Round {
  return {
    word: word.toUpperCase(),
    guessedLetters: [],
    wrongLetters: [],
    status: 'playing',
  };
}

/**
 * Normalizes raw guess input to a single uppercase A-Z letter, or `null` when
 * the input is not a usable letter.
 */
export function normalizeLetter(raw: string): string | null {
  if (raw.length !== 1) {
    return null;
  }
  const upper = raw.toUpperCase();
  return upper >= 'A' && upper <= 'Z' ? upper : null;
}

function isWordRevealed(word: string, guessedLetters: string[]): boolean {
  for (const char of word) {
    if (char >= 'A' && char <= 'Z' && !guessedLetters.includes(char)) {
      return false;
    }
  }
  return true;
}

/**
 * Applies a letter guess to a round, returning the resulting round and the
 * outcome. The input round is never mutated. Invalid and duplicate guesses
 * leave the round unchanged.
 */
export function applyGuess(round: Round, rawLetter: string): GuessResolution {
  if (round.status !== 'playing') {
    return { round, outcome: 'invalid' };
  }
  const letter = normalizeLetter(rawLetter);
  if (letter === null) {
    return { round, outcome: 'invalid' };
  }
  if (round.guessedLetters.includes(letter) || round.wrongLetters.includes(letter)) {
    return { round, outcome: 'duplicate' };
  }

  if (round.word.includes(letter)) {
    const guessedLetters = [...round.guessedLetters, letter];
    const status = isWordRevealed(round.word, guessedLetters) ? 'won' : 'playing';
    return {
      round: { ...round, guessedLetters, status },
      outcome: 'correct',
    };
  }

  const wrongLetters = [...round.wrongLetters, letter];
  const status = wrongLetters.length >= MAX_WRONG_GUESSES ? 'lost' : 'playing';
  return {
    round: { ...round, wrongLetters, status },
    outcome: 'incorrect',
  };
}

/**
 * Produces the masked representation of a word: revealed letters in place,
 * `null` for unguessed letter positions. Non-letter characters are always
 * revealed.
 */
export function maskWord(word: string, guessedLetters: string[]): (string | null)[] {
  return [...word].map((char) => {
    if (char < 'A' || char > 'Z') {
      return char;
    }
    return guessedLetters.includes(char) ? char : null;
  });
}

/** Derives the client-safe game view from a round (never exposes the word). */
export function toGameView(round: Round): GameView {
  return {
    maskedWord: maskWord(round.word, round.guessedLetters),
    guessedLetters: round.guessedLetters,
    wrongLetters: round.wrongLetters,
    wrongCount: round.wrongLetters.length,
    maxWrong: MAX_WRONG_GUESSES,
    status: round.status,
  };
}
