import { describe, it, expect } from 'vitest';
import { createRound, applyGuess } from '../server/game.js';
import { ROUND_OUTCOME, MAX_WRONG_GUESSES } from '../shared/models.js';

describe('createRound', () => {
  it('starts with no guesses, no wrong attempts, and no outcome', () => {
    expect(createRound('cactus')).toEqual({
      word: 'cactus',
      guessedLetters: [],
      wrongGuesses: 0,
      outcome: null,
    });
  });
});

describe('applyGuess', () => {
  it('records a correct letter without a wrong attempt', () => {
    const round = createRound('cactus');
    const result = applyGuess(round, 'c');
    expect(result).toEqual({ correct: true });
    expect(round.guessedLetters).toEqual(['c']);
    expect(round.wrongGuesses).toBe(0);
    expect(round.outcome).toBeNull();
  });

  it('records a wrong letter and advances the wrong-attempt count', () => {
    const round = createRound('cactus');
    const result = applyGuess(round, 'z');
    expect(result).toEqual({ correct: false });
    expect(round.guessedLetters).toEqual(['z']);
    expect(round.wrongGuesses).toBe(1);
    expect(round.outcome).toBeNull();
  });

  it('normalizes uppercase input to lowercase', () => {
    const round = createRound('cactus');
    expect(applyGuess(round, 'C')).toEqual({ correct: true });
    expect(round.guessedLetters).toEqual(['c']);
  });

  it('rejects a duplicate guess without changing the round', () => {
    const round = createRound('cactus');
    applyGuess(round, 'c');
    expect(() => applyGuess(round, 'c')).toThrow(
      expect.objectContaining({ code: 'DUPLICATE_GUESS' })
    );
    expect(round.guessedLetters).toEqual(['c']);
    expect(round.wrongGuesses).toBe(0);
  });

  it('rejects input that is not a single letter', () => {
    const round = createRound('cactus');
    for (const bad of ['', 'ab', '1', '!', ' ', undefined]) {
      expect(() => applyGuess(round, bad)).toThrow(
        expect.objectContaining({ code: 'INVALID_LETTER' })
      );
    }
    expect(round.guessedLetters).toEqual([]);
  });

  it('detects a win when every letter of the word is revealed', () => {
    const round = createRound('boom');
    applyGuess(round, 'b');
    applyGuess(round, 'o');
    applyGuess(round, 'm');
    expect(round.outcome).toBe(ROUND_OUTCOME.WON);
  });

  it('detects a loss when the wrong-guess limit is reached', () => {
    const round = createRound('cactus');
    for (const letter of ['z', 'q', 'w', 'x', 'y', 'p'].slice(0, MAX_WRONG_GUESSES)) {
      applyGuess(round, letter);
    }
    expect(round.wrongGuesses).toBe(MAX_WRONG_GUESSES);
    expect(round.outcome).toBe(ROUND_OUTCOME.LOST);
  });

  it('rejects guesses after the round has ended', () => {
    const round = createRound('boom');
    applyGuess(round, 'b');
    applyGuess(round, 'o');
    applyGuess(round, 'm');
    expect(() => applyGuess(round, 'z')).toThrow(
      expect.objectContaining({ code: 'ROUND_OVER' })
    );
  });
});
