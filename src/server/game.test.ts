import { describe, expect, it } from "vitest";
import { filterWords, processGuess, startRound } from "./game";

describe("word filtering and round generation", () => {
  it("uses only suitable words from the selected language", () => {
    expect(filterWords(["Sheriff", "", "two words", "bad-token", "fiets"])).toEqual(["sheriff", "fiets"]);
    expect(startRound("nl", "p1", () => 0).word).toBe("appel");
    expect(startRound("en", "p1", () => 0).word).toBe("prairie");
  });
});

describe("guess processing", () => {
  it("reveals correct guesses and alternates turns", () => {
    const round = { ...startRound("en", "p1", () => 0), word: "prairie" };
    const next = processGuess(round, ["p1", "p2"], "p1", "r");
    expect(next.round.revealed).toEqual(["_", "r", "_", "_", "r", "_", "_"]);
    expect(next.round.activePlayerId).toBe("p2");
    expect(next.event).toBe("correct");
  });

  it("tracks wrong and duplicate guesses without changing turn for duplicates", () => {
    const round = { ...startRound("en", "p1", () => 0), word: "prairie" };
    const wrong = processGuess(round, ["p1", "p2"], "p1", "z").round;
    expect(wrong.wrongGuesses).toEqual(["z"]);
    expect(wrong.activePlayerId).toBe("p2");
    const duplicate = processGuess(wrong, ["p1", "p2"], "p2", "z");
    expect(duplicate.event).toBe("duplicate");
    expect(duplicate.round.activePlayerId).toBe("p2");
  });

  it("rejects out-of-turn guesses and detects win and loss", () => {
    const round = { ...startRound("en", "p1", () => 0), word: "go", maxWrongGuesses: 1 };
    expect(processGuess(round, ["p1", "p2"], "p2", "g").event).toBe("out-of-turn");
    expect(processGuess(processGuess(round, ["p1", "p2"], "p1", "g").round, ["p1", "p2"], "p2", "o").round.status).toBe("won");
    expect(processGuess(round, ["p1", "p2"], "p1", "x").round.status).toBe("lost");
  });

  it("ignores guesses after a round has ended", () => {
    const ended = { ...startRound("en", "p1", () => 0), status: "won" as const };
    expect(processGuess(ended, ["p1", "p2"], "p1", "a").event).toBe("inactive");
  });
});
