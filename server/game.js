import { ROUND_OUTCOME, MAX_WRONG_GUESSES } from '../shared/models.js';

export class GameError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

export function createRound(word) {
  return {
    word,
    guessedLetters: [],
    wrongGuesses: 0,
    outcome: null,
  };
}

export function applyGuess(round, letter) {
  if (round.outcome !== null) {
    throw new GameError('ROUND_OVER', 'The round has already ended');
  }
  const guess = typeof letter === 'string' ? letter.toLowerCase() : '';
  if (!/^[a-z]$/.test(guess)) {
    throw new GameError('INVALID_LETTER', 'Guess one letter at a time');
  }
  if (round.guessedLetters.includes(guess)) {
    throw new GameError('DUPLICATE_GUESS', `The letter "${guess}" was already guessed`);
  }

  round.guessedLetters.push(guess);
  const correct = round.word.includes(guess);
  if (correct) {
    const allRevealed = [...round.word].every((l) => round.guessedLetters.includes(l));
    if (allRevealed) {
      round.outcome = ROUND_OUTCOME.WON;
    }
  } else {
    round.wrongGuesses += 1;
    if (round.wrongGuesses >= MAX_WRONG_GUESSES) {
      round.outcome = ROUND_OUTCOME.LOST;
    }
  }
  return { correct };
}
