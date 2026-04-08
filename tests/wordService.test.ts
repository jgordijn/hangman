import { describe, it, expect } from 'vitest';
import { WordService } from '../../src/server/wordService';

describe('WordService', () => {
  let service: WordService;

  beforeEach(() => {
    service = new WordService();
  });

  describe('getRandomWord', () => {
    it('should return a word from the English list', () => {
      const word = service.getRandomWord('english');
      expect(word).not.toBeNull();
      expect(word!.length).toBeGreaterThanOrEqual(3);
    });

    it('should return a word from the Dutch list', () => {
      const word = service.getRandomWord('dutch');
      expect(word).not.toBeNull();
      expect(word!.length).toBeGreaterThanOrEqual(3);
    });

    it('should return uppercase words', () => {
      const word = service.getRandomWord('english');
      expect(word).toBe(word!.toUpperCase());
    });
  });
});
