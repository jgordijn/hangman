import { MAX_WRONG_ATTEMPTS, type Round } from "../shared/models.js";

export type GuessRejection =
  | "round-over"
  | "not-your-turn"
  | "invalid-letter"
  | "duplicate";

export interface GuessResult {
  round: Round;
  accepted: boolean;
  reason?: GuessRejection;
}

/** Create a fresh playing round for the given secret word. */
export function createRound(word: string, firstPlayerId: string): Round {
  return {
    word: word.toLowerCase(),
    guessedLetters: [],
    wrongLetters: [],
    status: "playing",
    activePlayerId: firstPlayerId,
  };
}

/**
 * Apply a letter guess to a round. Pure: returns the resulting round and
 * whether the guess was accepted. Enforces alternating turns, validates the
 * letter, blocks duplicates, and computes win/loss state.
 */
export function applyGuess(
  round: Round,
  playerId: string,
  letter: string,
  players: readonly [string, string],
): GuessResult {
  if (round.status !== "playing") {
    return { round, accepted: false, reason: "round-over" };
  }

  if (round.activePlayerId !== playerId) {
    return { round, accepted: false, reason: "not-your-turn" };
  }

  const normalised = letter.trim().toLowerCase();
  if (normalised.length !== 1 || !/^[a-z]$/.test(normalised)) {
    return { round, accepted: false, reason: "invalid-letter" };
  }

  if (
    round.guessedLetters.includes(normalised) ||
    round.wrongLetters.includes(normalised)
  ) {
    return { round, accepted: false, reason: "duplicate" };
  }

  const isCorrect = round.word.includes(normalised);
  const guessedLetters = isCorrect
    ? [...round.guessedLetters, normalised]
    : round.guessedLetters;
  const wrongLetters = isCorrect
    ? round.wrongLetters
    : [...round.wrongLetters, normalised];

  const hasWon = round.word
    .split("")
    .every((char) => guessedLetters.includes(char));
  const hasLost = wrongLetters.length >= MAX_WRONG_ATTEMPTS;

  const status: Round["status"] = hasWon ? "won" : hasLost ? "lost" : "playing";
  const activePlayerId =
    status === "playing"
      ? players[0] === playerId
        ? players[1]
        : players[0]
      : null;

  return {
    round: { ...round, guessedLetters, wrongLetters, status, activePlayerId },
    accepted: true,
  };
}
