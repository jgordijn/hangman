import { describe, it, expect } from "vitest";
import {
  MAX_WRONG_ATTEMPTS,
  LANGUAGES,
  maskWord,
  isLanguage,
  isVisibility,
} from "../../src/shared/models.js";

describe("maskWord", () => {
  it("hides all letters when nothing has been guessed", () => {
    expect(maskWord("paard", [])).toBe("_____");
  });

  it("reveals guessed letters and keeps the rest hidden", () => {
    expect(maskWord("paard", ["a"])).toBe("_aa__");
  });

  it("reveals all letters when every letter is guessed", () => {
    expect(maskWord("cat", ["c", "a", "t"])).toBe("cat");
  });

  it("matches guessed letters case-insensitively", () => {
    expect(maskWord("Cat", ["C"])).toBe("c__");
  });
});

describe("language and visibility guards", () => {
  it("recognizes supported languages", () => {
    expect(isLanguage("nl")).toBe(true);
    expect(isLanguage("en")).toBe(true);
    expect(isLanguage("fr")).toBe(false);
  });

  it("recognizes supported visibilities", () => {
    expect(isVisibility("public")).toBe(true);
    expect(isVisibility("private")).toBe(true);
    expect(isVisibility("secret")).toBe(false);
  });

  it("exposes the supported language list and attempt budget", () => {
    expect(LANGUAGES).toEqual(["nl", "en"]);
    expect(MAX_WRONG_ATTEMPTS).toBe(6);
  });
});
