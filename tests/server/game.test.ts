import { describe, it, expect } from "vitest";
import { createRound, applyGuess } from "../../src/server/game.js";
import type { Round } from "../../src/shared/models.js";

const P1 = "p1";
const P2 = "p2";

function round(word: string, active = P1, overrides: Partial<Round> = {}): Round {
  return {
    word,
    guessedLetters: [],
    wrongLetters: [],
    status: "playing",
    activePlayerId: active,
    ...overrides,
  };
}

describe("createRound", () => {
  it("starts a fresh playing round with the first player active", () => {
    const r = createRound("horse", P1);
    expect(r.word).toBe("horse");
    expect(r.guessedLetters).toEqual([]);
    expect(r.wrongLetters).toEqual([]);
    expect(r.status).toBe("playing");
    expect(r.activePlayerId).toBe(P1);
  });
});

describe("applyGuess turn enforcement", () => {
  it("rejects a guess from a player when it is not their turn", () => {
    const result = applyGuess(round("horse", P1), P2, "h", [P1, P2]);
    expect(result.accepted).toBe(false);
    expect(result.reason).toBe("not-your-turn");
    expect(result.round.activePlayerId).toBe(P1);
  });

  it("passes the turn to the other player after a valid guess", () => {
    const result = applyGuess(round("horse", P1), P1, "h", [P1, P2]);
    expect(result.accepted).toBe(true);
    expect(result.round.activePlayerId).toBe(P2);
  });

  it("passes the turn back when the second player guesses", () => {
    const result = applyGuess(round("horse", P2), P2, "h", [P1, P2]);
    expect(result.accepted).toBe(true);
    expect(result.round.activePlayerId).toBe(P1);
  });
});

describe("applyGuess validation", () => {
  it("rejects a guess that is not a single letter", () => {
    const result = applyGuess(round("horse"), P1, "ab", [P1, P2]);
    expect(result.accepted).toBe(false);
    expect(result.reason).toBe("invalid-letter");
  });

  it("rejects a non-alphabetic guess", () => {
    const result = applyGuess(round("horse"), P1, "5", [P1, P2]);
    expect(result.accepted).toBe(false);
    expect(result.reason).toBe("invalid-letter");
  });

  it("rejects a duplicate letter that was already guessed", () => {
    const r = round("horse", P1, { guessedLetters: ["h"] });
    const result = applyGuess(r, P1, "H", [P1, P2]);
    expect(result.accepted).toBe(false);
    expect(result.reason).toBe("duplicate");
  });

  it("rejects a duplicate wrong letter", () => {
    const r = round("horse", P1, { wrongLetters: ["z"] });
    const result = applyGuess(r, P1, "z", [P1, P2]);
    expect(result.accepted).toBe(false);
    expect(result.reason).toBe("duplicate");
  });

  it("rejects guesses when the round is already finished", () => {
    const r = round("horse", P1, { status: "won" });
    const result = applyGuess(r, P1, "x", [P1, P2]);
    expect(result.accepted).toBe(false);
    expect(result.reason).toBe("round-over");
  });
});

describe("applyGuess outcomes", () => {
  it("records a correct guess", () => {
    const result = applyGuess(round("horse"), P1, "h", [P1, P2]);
    expect(result.round.guessedLetters).toContain("h");
    expect(result.round.wrongLetters).toEqual([]);
    expect(result.round.status).toBe("playing");
  });

  it("records a wrong guess", () => {
    const result = applyGuess(round("horse"), P1, "z", [P1, P2]);
    expect(result.round.wrongLetters).toContain("z");
    expect(result.round.guessedLetters).toEqual([]);
  });

  it("marks the round won when the last letter is guessed", () => {
    const r = round("cat", P1, { guessedLetters: ["c", "a"] });
    const result = applyGuess(r, P1, "t", [P1, P2]);
    expect(result.round.status).toBe("won");
    expect(result.round.activePlayerId).toBeNull();
  });

  it("marks the round lost on the sixth wrong guess", () => {
    const r = round("cat", P1, { wrongLetters: ["b", "d", "e", "f", "g"] });
    const result = applyGuess(r, P1, "h", [P1, P2]);
    expect(result.round.status).toBe("lost");
    expect(result.round.activePlayerId).toBeNull();
  });

  it("does not pass the turn when the round ends", () => {
    const r = round("cat", P1, { guessedLetters: ["c", "a"] });
    const result = applyGuess(r, P1, "t", [P1, P2]);
    expect(result.round.activePlayerId).toBeNull();
  });
});
