export function createRound(word) {
  return {
    word,
    guessedLetters: [],
    wrongGuesses: 0,
    outcome: null,
  };
}
