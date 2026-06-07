import type { Language } from '@hangman/shared';

export function languageLabel(language: Language): string {
  return language === 'nl' ? 'Dutch' : 'English';
}

export function languageFlag(language: Language): string {
  return language === 'nl' ? '🇳🇱' : '🇬🇧';
}
