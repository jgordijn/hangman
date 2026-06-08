import { describe, it, expect } from 'vitest';
import {
  createRound,
  applyGuess,
  maskWord,
  toGameView,
  normalizeLetter,
} from '../../src/shared/gameLogic.js';
import { MAX_WRONG_GUESSES } from '../../src/shared/models.js';

describe('createRound', () => {
  it('starts a round with an uppercased word and no guesses', () => {
    const round = createRound('cactus');
    expect(round.word).toBe('CACTUS');
    expect(round.guessedLetters).toEqual([]);
    expect(round.wrongLetters).toEqual([]);
    expect(round.status).toBe('playing');
  });
});

describe('normalizeLetter', () => {
  it('uppercases a single ascii letter', () => {
    expect(normalizeLetter('a')).toBe('A');
    expect(normalizeLetter('Z')).toBe('Z');
  });

  it('rejects non-letters, multi-character input and empty input', () => {
    expect(normalizeLetter('1')).toBeNull();
    expect(normalizeLetter('ab')).toBeNull();
    expect(normalizeLetter('')).toBeNull();
    expect(normalizeLetter(' ')).toBeNull();
    expect(normalizeLetter('é')).toBeNull();
  });
});

describe('applyGuess', () => {
  it('records a correct guess and keeps the round playing', () => {
    const round = createRound('cat');
    const { round: next, outcome } = applyGuess(round, 'a');
    expect(outcome).toBe('correct');
    expect(next.guessedLetters).toEqual(['A']);
    expect(next.wrongLetters).toEqual([]);
    expect(next.status).toBe('playing');
  });

  it('does not mutate the original round', () => {
    const round = createRound('cat');
    applyGuess(round, 'a');
    expect(round.guessedLetters).toEqual([]);
  });

  it('records an incorrect guess', () => {
    const { round: next, outcome } = applyGuess(createRound('cat'), 'z');
    expect(outcome).toBe('incorrect');
    expect(next.wrongLetters).toEqual(['Z']);
    expect(next.status).toBe('playing');
  });

  it('wins the round when the last letter is revealed', () => {
    let round = createRound('go');
    round = applyGuess(round, 'g').round;
    const { round: next, outcome } = applyGuess(round, 'o');
    expect(outcome).toBe('correct');
    expect(next.status).toBe('won');
  });

  it('loses the round after the maximum wrong guesses', () => {
    let round = createRound('go');
    const wrong = ['b', 'c', 'd', 'f', 'h', 'j'];
    expect(wrong).toHaveLength(MAX_WRONG_GUESSES);
    let outcome = '';
    for (const letter of wrong) {
      const res = applyGuess(round, letter);
      round = res.round;
      outcome = res.outcome;
    }
    expect(outcome).toBe('incorrect');
    expect(round.status).toBe('lost');
    expect(round.wrongLetters).toHaveLength(MAX_WRONG_GUESSES);
  });

  it('treats a previously correct letter as a duplicate', () => {
    const round = applyGuess(createRound('cat'), 'a').round;
    const { round: next, outcome } = applyGuess(round, 'A');
    expect(outcome).toBe('duplicate');
    expect(next).toBe(round);
  });

  it('treats a previously wrong letter as a duplicate', () => {
    const round = applyGuess(createRound('cat'), 'z').round;
    const { outcome } = applyGuess(round, 'z');
    expect(outcome).toBe('duplicate');
  });

  it('rejects an invalid letter without changing the round', () => {
    const round = createRound('cat');
    const { round: next, outcome } = applyGuess(round, '5');
    expect(outcome).toBe('invalid');
    expect(next).toBe(round);
  });

  it('rejects a guess once the round is already over', () => {
    let round = createRound('hi');
    round = applyGuess(round, 'h').round;
    round = applyGuess(round, 'i').round;
    expect(round.status).toBe('won');
    const { round: next, outcome } = applyGuess(round, 'x');
    expect(outcome).toBe('invalid');
    expect(next).toBe(round);
  });
});

describe('maskWord', () => {
  it('hides unguessed letters and reveals guessed ones', () => {
    expect(maskWord('CAT', ['A'])).toEqual([null, 'A', null]);
    expect(maskWord('CAT', ['C', 'A', 'T'])).toEqual(['C', 'A', 'T']);
  });

  it('always reveals non-letter characters such as hyphens', () => {
    expect(maskWord('A-B', ['A'])).toEqual(['A', '-', null]);
  });
});

describe('toGameView', () => {
  it('produces a client-safe view without exposing the secret word', () => {
    const round = applyGuess(createRound('cat'), 'a').round;
    const view = toGameView(round);
    expect(view).toEqual({
      maskedWord: [null, 'A', null],
      guessedLetters: ['A'],
      wrongLetters: [],
      wrongCount: 0,
      maxWrong: MAX_WRONG_GUESSES,
      status: 'playing',
    });
    expect(JSON.stringify(view)).not.toContain('CAT');
  });

  it('reports wrong count from the wrong letters', () => {
    const round = applyGuess(createRound('cat'), 'z').round;
    expect(toGameView(round).wrongCount).toBe(1);
  });
});
