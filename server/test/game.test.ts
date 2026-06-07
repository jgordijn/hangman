import { describe, expect, it } from 'vitest';
import { applyGuess, newRound, type Round, toGameView } from '../src/game.js';

const P1 = 'p1';
const P2 = 'p2';

function roundOf(word: string, active = P1): Round {
  return { word, guessed: [], wrong: [], activePlayerId: active, maxWrong: 6, outcome: null };
}

function guess(round: Round, player: string, letter: string) {
  const other = player === P1 ? P2 : P1;
  return applyGuess(round, player, letter, other);
}

describe('newRound', () => {
  it('picks a word for the language and sets the first player active', () => {
    const round = newRound('en', P1, () => 0);
    expect(round.word).toMatch(/^[A-Z]+$/);
    expect(round.activePlayerId).toBe(P1);
    expect(round.outcome).toBeNull();
  });
});

describe('applyGuess turn handling', () => {
  it('passes the turn to the other player after a correct guess', () => {
    const result = guess(roundOf('CAT'), P1, 'C');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.correct).toBe(true);
    expect(result.round.activePlayerId).toBe(P2);
  });

  it('passes the turn to the other player after a wrong guess', () => {
    const result = guess(roundOf('CAT'), P1, 'Z');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.correct).toBe(false);
    expect(result.round.wrong).toEqual(['Z']);
    expect(result.round.activePlayerId).toBe(P2);
  });

  it('rejects a guess from the player whose turn it is not', () => {
    const result = guess(roundOf('CAT', P1), P2, 'C');
    expect(result).toEqual({ ok: false, reason: 'not_your_turn' });
  });
});

describe('applyGuess validation', () => {
  it('rejects duplicate letters without passing the turn', () => {
    const first = guess(roundOf('CAT'), P1, 'C');
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    const back = guess(first.round, P2, 'A');
    expect(back.ok).toBe(true);
    if (!back.ok) return;
    const dup = guess(back.round, P1, 'C');
    expect(dup).toEqual({ ok: false, reason: 'duplicate' });
  });

  it('rejects non-letter guesses', () => {
    expect(guess(roundOf('CAT'), P1, '1')).toEqual({ ok: false, reason: 'invalid_letter' });
    expect(guess(roundOf('CAT'), P1, 'ab')).toEqual({ ok: false, reason: 'invalid_letter' });
  });
});

describe('win and loss detection', () => {
  it('marks the round won when the last letter is revealed', () => {
    let round = roundOf('HI');
    const a = guess(round, P1, 'H');
    expect(a.ok && a.round.outcome).toBeNull();
    if (!a.ok) return;
    const b = guess(a.round, P2, 'I');
    expect(b.ok).toBe(true);
    if (!b.ok) return;
    expect(b.round.outcome).toBe('won');
  });

  it('marks the round lost after the maximum wrong guesses', () => {
    let round = roundOf('AB');
    const wrongLetters = ['Z', 'Y', 'X', 'W', 'V', 'U'];
    let player = P1;
    for (const letter of wrongLetters) {
      const result = guess(round, player, letter);
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      round = result.round;
      player = player === P1 ? P2 : P1;
    }
    expect(round.wrong).toHaveLength(6);
    expect(round.outcome).toBe('lost');
  });

  it('rejects guesses once the round is over', () => {
    let round = roundOf('HI');
    const a = guess(round, P1, 'H');
    if (!a.ok) return;
    const b = guess(a.round, P2, 'I');
    if (!b.ok) return;
    const after = guess(b.round, P1, 'X');
    expect(after).toEqual({ ok: false, reason: 'round_over' });
  });
});

describe('toGameView', () => {
  it('masks unguessed letters and reveals the word only when finished', () => {
    const round = roundOf('CAT');
    const inProgress = guess(round, P1, 'C');
    if (!inProgress.ok) return;
    const view = toGameView(inProgress.round);
    expect(view.masked).toEqual(['C', null, null]);
    expect(view.revealedWord).toBeNull();
    expect(view.activePlayerId).toBe(P2);
  });

  it('reveals the full word and clears the active player when finished', () => {
    let round = roundOf('HI');
    const a = guess(round, P1, 'H');
    if (!a.ok) return;
    const b = guess(a.round, P2, 'I');
    if (!b.ok) return;
    const view = toGameView(b.round);
    expect(view.status).toBe('finished');
    expect(view.revealedWord).toBe('HI');
    expect(view.activePlayerId).toBeNull();
    expect(view.outcome).toBe('won');
  });
});
