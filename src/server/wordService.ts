import { Language } from '../shared/models';
import { englishWords } from '../words/english';
import { dutchWords } from '../words/dutch';

export class WordService {
  private words: Map<Language, string[]> = new Map();

  constructor() {
    this.words.set('english', this.filterWords(englishWords));
    this.words.set('dutch', this.filterWords(dutchWords));
  }

  getRandomWord(language: Language): string | null {
    const list = this.words.get(language);
    if (!list || list.length === 0) return null;

    const index = Math.floor(Math.random() * list.length);
    return list[index].toUpperCase();
  }

  private filterWords(words: string[]): string[] {
    return words.filter((w) => {
      if (!w || w.trim().length === 0) return false;
      if (w.length < 3) return false;
      if (w.length > 15) return false;
      if (!/^[a-zA-ZÀ-ÿ]+$/.test(w)) return false;
      if (w.includes(' ') || w.includes('-')) return false;
      return true;
    });
  }
}
