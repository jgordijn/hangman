import type { Language } from "../shared/models.js";

const MIN_LENGTH = 3;
const MAX_LENGTH = 12;

/** Curated, common words suitable for general hangman play. */
const RAW_WORD_LISTS: Record<Language, string[]> = {
  nl: [
    "paard",
    "huis",
    "boom",
    "fiets",
    "appel",
    "straat",
    "venster",
    "molen",
    "kaas",
    "winkel",
    "zomer",
    "winter",
    "bloem",
    "vogel",
    "tafel",
    "stoel",
    "school",
    "boek",
    "water",
    "vuur",
    "wolk",
    "regen",
    "sneeuw",
    "strand",
    "berg",
    "rivier",
    "brug",
    "kasteel",
    "ridder",
    "draak",
    "koning",
    "koningin",
    "muziek",
    "dansen",
    "lopen",
    "spelen",
    "lachen",
    "koffie",
    "brood",
    "chocolade",
    "vakantie",
    "trein",
    "vliegtuig",
    "haven",
    "markt",
    "cowboy",
    "sheriff",
    "saloon",
    "woestijn",
    "cactus",
  ],
  en: [
    "horse",
    "house",
    "river",
    "bridge",
    "castle",
    "knight",
    "dragon",
    "wizard",
    "forest",
    "mountain",
    "desert",
    "saloon",
    "outlaw",
    "sheriff",
    "cactus",
    "canyon",
    "wagon",
    "rifle",
    "boots",
    "guitar",
    "summer",
    "winter",
    "flower",
    "window",
    "garden",
    "coffee",
    "bread",
    "cheese",
    "market",
    "harbor",
    "engine",
    "rocket",
    "planet",
    "ocean",
    "island",
    "thunder",
    "lantern",
    "puzzle",
    "rabbit",
    "tiger",
    "jungle",
    "compass",
    "treasure",
    "whistle",
    "cowboy",
    "saddle",
    "lasso",
    "badge",
    "trail",
    "bounty",
  ],
};

/** Determine whether a candidate entry is usable as a hangman word. */
export function isValidWord(value: string): boolean {
  const trimmed = value.trim();
  if (trimmed.length < MIN_LENGTH || trimmed.length > MAX_LENGTH) {
    return false;
  }
  return /^[a-z]+$/i.test(trimmed);
}

/** Normalise and de-duplicate a raw list, discarding unsuitable entries. */
export function filterWords(words: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const word of words) {
    if (!isValidWord(word)) {
      continue;
    }
    const normalised = word.trim().toLowerCase();
    if (seen.has(normalised)) {
      continue;
    }
    seen.add(normalised);
    result.push(normalised);
  }
  return result;
}

/** Get the curated, filtered word list for a language. */
export function getWordList(language: Language): string[] {
  return filterWords(RAW_WORD_LISTS[language]);
}

/** Choose a word from the configured language using a random source in [0, 1). */
export function pickWord(language: Language, random: () => number = Math.random): string {
  const list = getWordList(language);
  const index = Math.min(list.length - 1, Math.floor(random() * list.length));
  return list[index] as string;
}
