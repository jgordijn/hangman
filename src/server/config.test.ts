import { describe, expect, it } from "vitest";
import { getRuntimeConfig } from "./config";

describe("runtime configuration", () => {
  it("uses local defaults when no environment is supplied", () => {
    expect(getRuntimeConfig({})).toEqual({
      host: "0.0.0.0",
      port: 8787,
      baseUrl: "http://localhost:8787"
    });
  });

  it("uses explicit host, port, and advertised base URL", () => {
    expect(
      getRuntimeConfig({
        HOST: "127.0.0.1",
        PORT: "9000",
        PUBLIC_BASE_URL: "https://hangman.example.test/game/"
      })
    ).toEqual({
      host: "127.0.0.1",
      port: 9000,
      baseUrl: "https://hangman.example.test/game"
    });
  });

  it("rejects invalid ports", () => {
    expect(() => getRuntimeConfig({ PORT: "nope" })).toThrow("PORT must be a number between 1 and 65535");
    expect(() => getRuntimeConfig({ PORT: "70000" })).toThrow("PORT must be a number between 1 and 65535");
  });
});
