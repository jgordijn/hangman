import { describe, it, expect } from 'vitest';
import {
  VISIBILITY,
  LANGUAGE,
  ROOM_STATUS,
  ROUND_OUTCOME,
  MAX_WRONG_GUESSES,
  MAX_PLAYERS,
  isValidVisibility,
  isValidLanguage,
  maskWord,
  roomUrl,
} from '../shared/models.js';

describe('shared models', () => {
  it('defines public and private room visibility', () => {
    expect(VISIBILITY).toEqual({ PUBLIC: 'public', PRIVATE: 'private' });
  });

  it('defines Dutch and English game languages', () => {
    expect(LANGUAGE).toEqual({ DUTCH: 'nl', ENGLISH: 'en' });
  });

  it('defines the room lifecycle states', () => {
    expect(ROOM_STATUS).toEqual({
      WAITING: 'waiting',
      PLAYING: 'playing',
      FINISHED: 'finished',
    });
  });

  it('defines the round outcomes', () => {
    expect(ROUND_OUTCOME).toEqual({ WON: 'won', LOST: 'lost' });
  });

  it('limits a round to six wrong guesses and a room to two players', () => {
    expect(MAX_WRONG_GUESSES).toBe(6);
    expect(MAX_PLAYERS).toBe(2);
  });

  it('validates visibility values', () => {
    expect(isValidVisibility('public')).toBe(true);
    expect(isValidVisibility('private')).toBe(true);
    expect(isValidVisibility('secret')).toBe(false);
  });

  it('validates language values', () => {
    expect(isValidLanguage('nl')).toBe(true);
    expect(isValidLanguage('en')).toBe(true);
    expect(isValidLanguage('fr')).toBe(false);
  });
});

describe('maskWord', () => {
  it('hides unguessed letters', () => {
    expect(maskWord('cactus', [])).toEqual([null, null, null, null, null, null]);
  });

  it('reveals every position of a guessed letter', () => {
    expect(maskWord('cactus', ['c'])).toEqual(['c', null, 'c', null, null, null]);
  });

  it('reveals the full word once all letters are guessed', () => {
    expect(maskWord('boom', ['b', 'o', 'm'])).toEqual(['b', 'o', 'o', 'm']);
  });
});

describe('roomUrl', () => {
  it('builds a shareable direct link from the advertised base URL', () => {
    expect(roomUrl('https://hangman.example.com', 'abc123')).toBe(
      'https://hangman.example.com/room/abc123'
    );
  });
});
