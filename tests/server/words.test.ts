import { describe, it, expect } from "vitest";
import {
  isValidWord,
  filterWords,
  getWordList,
  pickWord,
} from "../../src/server/words.js";

describe("isValidWord", () => {
  it("accepts a normal lowercase word", () => {
    expect(isValidWord("paard")).toBe(true);
  });

  it("rejects empty strings", () => {
    expect(isValidWord("")).toBe(false);
    expect(isValidWord("   ")).toBe(false);
  });

  it("rejects words that are too short", () => {
    expect(isValidWord("at")).toBe(false);
  });

  it("rejects words that are too long", () => {
    expect(isValidWord("a".repeat(13))).toBe(false);
  });

  it("rejects words with digits or punctuation", () => {
    expect(isValidWord("ca7")).toBe(false);
    expect(isValidWord("two words")).toBe(false);
    expect(isValidWord("co-op")).toBe(false);
  });

  it("accepts words regardless of letter casing", () => {
    expect(isValidWord("HUIS")).toBe(true);
  });
});

describe("filterWords", () => {
  it("keeps only valid words, lower-cases them and removes duplicates", () => {
    const result = filterWords(["Paard", "paard", "a7", "", "huis"]);
    expect(result).toEqual(["paard", "huis"]);
  });
});

describe("getWordList", () => {
  it("returns a non-trivial curated Dutch list", () => {
    const words = getWordList("nl");
    expect(words.length).toBeGreaterThanOrEqual(30);
    expect(words.every(isValidWord)).toBe(true);
  });

  it("returns a non-trivial curated English list", () => {
    const words = getWordList("en");
    expect(words.length).toBeGreaterThanOrEqual(30);
    expect(words.every(isValidWord)).toBe(true);
  });

  it("returns distinct lists per language", () => {
    expect(getWordList("nl")).not.toEqual(getWordList("en"));
  });
});

describe("pickWord", () => {
  it("returns a word from the configured language list", () => {
    const word = pickWord("en", () => 0);
    expect(getWordList("en")).toContain(word);
  });

  it("uses the random source to choose an index", () => {
    const list = getWordList("nl");
    const word = pickWord("nl", () => 0.999999);
    expect(word).toBe(list[list.length - 1]);
  });

  it("defaults to Math.random when no source is provided", () => {
    const word = pickWord("en");
    expect(getWordList("en")).toContain(word);
  });
});
