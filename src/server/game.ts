import type { GameStatus, Language, RoundState } from "../shared/models.js";
import { wordLists } from "./words.js";

export type GuessEvent = "correct" | "wrong" | "duplicate" | "out-of-turn" | "inactive";

const maxWrongGuesses = 6;

export function filterWords(words: string[]): string[] {
  return words
    .map((word) => word.trim().toLowerCase())
    .filter((word) => /^[a-z]+$/.test(word) && word.length >= 3 && word.length <= 12);
}

export function selectWord(language: Language, random: () => number): string {
  const candidates = filterWords(wordLists[language]);
  const index = Math.min(candidates.length - 1, Math.floor(random() * candidates.length));
  return candidates[index];
}

export function startRound(language: Language, activePlayerId: string, random: () => number): RoundState {
  const word = selectWord(language, random);
  return {
    word,
    revealed: Array.from(word, () => "_"),
    guesses: [],
    wrongGuesses: [],
    maxWrongGuesses,
    status: "playing",
    activePlayerId,
    winner: null
  };
}

export function processGuess(
  round: RoundState,
  playerIds: string[],
  playerId: string,
  rawGuess: string
): { round: RoundState; event: GuessEvent; message: string } {
  if (round.status !== "playing") {
    return { round, event: "inactive", message: "This round is no longer active." };
  }
  if (round.activePlayerId !== playerId) {
    return { round, event: "out-of-turn", message: `It is ${round.activePlayerId}'s turn.` };
  }

  const guess = rawGuess.trim().toLowerCase().slice(0, 1);
  if (!/^[a-z]$/.test(guess) || round.guesses.includes(guess)) {
    return { round, event: "duplicate", message: "That letter has already been tried." };
  }

  const nextGuesses = [...round.guesses, guess];
  const isCorrect = round.word.includes(guess);
  const revealed = isCorrect
    ? Array.from(round.word, (letter, index) => (letter === guess ? letter : round.revealed[index]))
    : round.revealed;
  const wrongGuesses = isCorrect ? round.wrongGuesses : [...round.wrongGuesses, guess];
  const status = getStatus(round.word, revealed, wrongGuesses.length, round.maxWrongGuesses);
  const activePlayerId = status === "playing" ? nextPlayer(playerIds, playerId) : null;

  return {
    round: {
      ...round,
      revealed,
      guesses: nextGuesses,
      wrongGuesses,
      status,
      activePlayerId,
      winner: status === "won" ? "players" : status === "lost" ? "outlaw" : null
    },
    event: isCorrect ? "correct" : "wrong",
    message: isCorrect ? "Correct letter." : "Wrong letter."
  };
}

function getStatus(word: string, revealed: string[], wrongCount: number, allowedWrong: number): GameStatus {
  if (revealed.join("") === word) {
    return "won";
  }
  if (wrongCount >= allowedWrong) {
    return "lost";
  }
  return "playing";
}

function nextPlayer(playerIds: string[], currentPlayerId: string): string {
  const currentIndex = playerIds.indexOf(currentPlayerId);
  return playerIds[(currentIndex + 1) % playerIds.length];
}
