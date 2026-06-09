import { describe, it, expect } from 'vitest';
import { extractRoomId } from '../shared/view.js';

describe('extractRoomId', () => {
  it('accepts a bare room code', () => {
    expect(extractRoomId('a1b2c3d4')).toBe('a1b2c3d4');
  });

  it('accepts a full room link', () => {
    expect(extractRoomId('https://hangman.example.com/room/a1b2c3d4')).toBe('a1b2c3d4');
  });

  it('accepts a room link with trailing parts', () => {
    expect(extractRoomId('http://localhost:3000/room/a1b2c3d4?invite=1')).toBe('a1b2c3d4');
  });

  it('trims surrounding whitespace', () => {
    expect(extractRoomId('  a1b2c3d4  ')).toBe('a1b2c3d4');
  });

  it('rejects text that contains no room code', () => {
    expect(extractRoomId(null)).toBeNull();
    expect(extractRoomId('')).toBeNull();
    expect(extractRoomId('   ')).toBeNull();
    expect(extractRoomId('not a link!')).toBeNull();
    expect(extractRoomId('https://hangman.example.com/lobby')).toBeNull();
  });
});

const { statusMessage, canGuess, letterStates } = await import('../shared/view.js');

function snapshot(overrides = {}) {
  return {
    id: 'r1',
    status: 'playing',
    language: 'en',
    players: [
      { id: 'p1', name: 'Lucky', connected: true },
      { id: 'p2', name: 'Joe', connected: true },
    ],
    activePlayerId: 'p1',
    round: {
      maskedWord: ['c', null, 'c', null, null, null],
      guessedLetters: ['c', 'z'],
      wrongGuesses: 1,
      outcome: null,
      word: null,
    },
    ...overrides,
  };
}

describe('statusMessage', () => {
  it('invites patience while waiting for a partner', () => {
    const room = snapshot({ status: 'waiting', round: null, activePlayerId: null });
    expect(statusMessage(room, 'p1')).toMatch(/waiting/i);
  });

  it('tells the active player it is their turn', () => {
    expect(statusMessage(snapshot(), 'p1')).toMatch(/your turn/i);
  });

  it('names the other player when it is their turn', () => {
    expect(statusMessage(snapshot(), 'p2')).toContain('Lucky');
  });

  it('celebrates a shared win and reveals the word', () => {
    const room = snapshot({
      status: 'finished',
      activePlayerId: null,
      round: { ...snapshot().round, outcome: 'won', word: 'cactus' },
    });
    const message = statusMessage(room, 'p1');
    expect(message).toMatch(/won|saved/i);
    expect(message).toContain('cactus');
  });

  it('mourns a loss and reveals the word', () => {
    const room = snapshot({
      status: 'finished',
      activePlayerId: null,
      round: { ...snapshot().round, outcome: 'lost', word: 'cactus' },
    });
    const message = statusMessage(room, 'p1');
    expect(message).toContain('cactus');
  });
});

describe('canGuess', () => {
  it('allows only the active player during an active round', () => {
    expect(canGuess(snapshot(), 'p1')).toBe(true);
    expect(canGuess(snapshot(), 'p2')).toBe(false);
  });

  it('allows nobody outside an active round', () => {
    const room = snapshot({ status: 'waiting', round: null, activePlayerId: null });
    expect(canGuess(room, 'p1')).toBe(false);
  });
});

describe('letterStates', () => {
  it('classifies guessed letters as correct or wrong', () => {
    expect(letterStates(snapshot().round)).toEqual({ c: 'correct', z: 'wrong' });
  });

  it('returns nothing when there is no round', () => {
    expect(letterStates(null)).toEqual({});
  });
});

const { displayedLetters } = await import('../shared/view.js');

describe('displayedLetters', () => {
  it('shows the masked word during an active round', () => {
    expect(displayedLetters(snapshot().round)).toEqual(['c', null, 'c', null, null, null]);
  });

  it('reveals the full word once the round has ended', () => {
    const round = { ...snapshot().round, outcome: 'lost', word: 'cactus' };
    expect(displayedLetters(round)).toEqual(['c', 'a', 'c', 't', 'u', 's']);
  });
});
