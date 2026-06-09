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
    expect(extractRoomId('')).toBeNull();
    expect(extractRoomId('   ')).toBeNull();
    expect(extractRoomId('not a link!')).toBeNull();
    expect(extractRoomId('https://hangman.example.com/lobby')).toBeNull();
  });
});
