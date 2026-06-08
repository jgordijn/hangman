import { describe, it, expect } from "vitest";
import { parseRoomId, roomIdFromSearch } from "../../src/client/links.js";

describe("parseRoomId", () => {
  it("returns null for empty input", () => {
    expect(parseRoomId("")).toBeNull();
    expect(parseRoomId("   ")).toBeNull();
  });

  it("extracts the code from a full share url", () => {
    expect(parseRoomId("http://localhost:3000/?room=ABC123")).toBe("ABC123");
  });

  it("extracts the code when room is not the first query param", () => {
    expect(parseRoomId("http://x/?a=1&room=ZZ9")).toBe("ZZ9");
  });

  it("treats a bare code as the room id", () => {
    expect(parseRoomId("ABC123")).toBe("ABC123");
  });

  it("returns null when a room param has no value", () => {
    expect(parseRoomId("http://x/?room=")).toBe("http://x/?room=");
  });
});

describe("roomIdFromSearch", () => {
  it("reads the room id from a search string", () => {
    expect(roomIdFromSearch("?room=ABC123")).toBe("ABC123");
  });

  it("decodes encoded values", () => {
    expect(roomIdFromSearch("?room=AB%20C")).toBe("AB C");
  });

  it("returns null when there is no room param", () => {
    expect(roomIdFromSearch("?other=1")).toBeNull();
  });
});
