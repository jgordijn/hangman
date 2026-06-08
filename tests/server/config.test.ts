import { describe, it, expect } from "vitest";
import { loadConfig, roomUrl } from "../../src/server/config.js";

describe("loadConfig", () => {
  it("uses defaults when no env values are provided", () => {
    const config = loadConfig({});
    expect(config.host).toBe("0.0.0.0");
    expect(config.port).toBe(3000);
    expect(config.baseUrl).toBe("http://localhost:3000");
  });

  it("reads host and port from the environment", () => {
    const config = loadConfig({ HOST: "127.0.0.1", PORT: "8080" });
    expect(config.host).toBe("127.0.0.1");
    expect(config.port).toBe(8080);
  });

  it("derives the base url from host and port when not advertised", () => {
    const config = loadConfig({ HOST: "192.168.1.10", PORT: "4000" });
    expect(config.baseUrl).toBe("http://192.168.1.10:4000");
  });

  it("uses 0.0.0.0 bind host but localhost in the derived base url", () => {
    const config = loadConfig({ HOST: "0.0.0.0", PORT: "5000" });
    expect(config.baseUrl).toBe("http://localhost:5000");
  });

  it("prefers an explicitly advertised base url and strips trailing slashes", () => {
    const config = loadConfig({ BASE_URL: "https://hangman.example.com/" });
    expect(config.baseUrl).toBe("https://hangman.example.com");
  });

  it("falls back to the default port when PORT is not a number", () => {
    const config = loadConfig({ PORT: "not-a-number" });
    expect(config.port).toBe(3000);
  });
});

describe("roomUrl", () => {
  it("builds a shareable direct room link from the base url", () => {
    expect(roomUrl("https://hangman.example.com", "ABC123")).toBe(
      "https://hangman.example.com/?room=ABC123",
    );
  });
});
