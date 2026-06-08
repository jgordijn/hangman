import { describe, it, expect } from 'vitest';
import {
  LANGUAGES,
  VISIBILITIES,
  ROOM_STATUSES,
  MAX_PLAYERS,
  MAX_WRONG_GUESSES,
  isLanguage,
  isVisibility,
} from '../../src/shared/models.js';

describe('domain constants', () => {
  it('supports exactly Dutch and English', () => {
    expect(LANGUAGES).toEqual(['nl', 'en']);
  });

  it('supports exactly public and private visibility', () => {
    expect(VISIBILITIES).toEqual(['public', 'private']);
  });

  it('defines the three room lifecycle states', () => {
    expect(ROOM_STATUSES).toEqual(['waiting', 'playing', 'finished']);
  });

  it('limits rooms to two players', () => {
    expect(MAX_PLAYERS).toBe(2);
  });

  it('allows a fixed number of wrong guesses per round', () => {
    expect(MAX_WRONG_GUESSES).toBe(6);
  });
});

describe('isLanguage', () => {
  it('accepts supported languages', () => {
    expect(isLanguage('nl')).toBe(true);
    expect(isLanguage('en')).toBe(true);
  });

  it('rejects anything else', () => {
    expect(isLanguage('fr')).toBe(false);
    expect(isLanguage('')).toBe(false);
    expect(isLanguage(42)).toBe(false);
    expect(isLanguage(null)).toBe(false);
    expect(isLanguage(undefined)).toBe(false);
  });
});

describe('isVisibility', () => {
  it('accepts supported visibilities', () => {
    expect(isVisibility('public')).toBe(true);
    expect(isVisibility('private')).toBe(true);
  });

  it('rejects anything else', () => {
    expect(isVisibility('hidden')).toBe(false);
    expect(isVisibility(0)).toBe(false);
    expect(isVisibility(null)).toBe(false);
  });
});
