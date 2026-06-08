import { describe, it, expect, beforeEach } from "vitest";
import { RoomManager, type RoomResult } from "../../src/server/roomManager.js";
import type { Room } from "../../src/shared/models.js";

function okRoom<E extends string>(result: RoomResult<E>): Room {
  if (!result.ok) throw new Error(`expected ok, got ${result.error}`);
  return result.room;
}

function errCode<E extends string>(result: RoomResult<E>): E {
  if (result.ok) throw new Error("expected an error result");
  return result.error;
}

let ids: string[];

function makeManager(): RoomManager {
  ids = [];
  let counter = 0;
  return new RoomManager({
    baseUrl: "http://localhost:3000",
    generateId: () => {
      const id = `room${++counter}`;
      ids.push(id);
      return id;
    },
    // Always pick the first word for deterministic rounds.
    random: () => 0,
  });
}

let manager: RoomManager;
beforeEach(() => {
  manager = makeManager();
});

describe("createRoom", () => {
  it("creates a waiting room with the host as the only player", () => {
    const room = manager.createRoom({
      visibility: "public",
      language: "en",
      hostId: "h1",
      hostName: "Host",
    });
    expect(room.id).toBe("room1");
    expect(room.visibility).toBe("public");
    expect(room.language).toBe("en");
    expect(room.status).toBe("waiting");
    expect(room.players).toHaveLength(1);
    expect(room.players[0]?.id).toBe("h1");
    expect(room.round).toBeNull();
  });

  it("supports creating a private Dutch room", () => {
    const room = manager.createRoom({
      visibility: "private",
      language: "nl",
      hostId: "h1",
      hostName: "Host",
    });
    expect(room.visibility).toBe("private");
    expect(room.language).toBe("nl");
  });
});

describe("listPublicRooms", () => {
  it("lists only public waiting rooms with an open slot", () => {
    manager.createRoom({ visibility: "public", language: "en", hostId: "a", hostName: "A" });
    manager.createRoom({ visibility: "private", language: "nl", hostId: "b", hostName: "B" });
    const lobby = manager.listPublicRooms();
    expect(lobby).toHaveLength(1);
    expect(lobby[0]?.id).toBe("room1");
    expect(lobby[0]?.language).toBe("en");
    expect(lobby[0]?.playerCount).toBe(1);
    expect(lobby[0]?.url).toBe("http://localhost:3000/?room=room1");
  });

  it("excludes rooms once they are full / playing", () => {
    const room = manager.createRoom({ visibility: "public", language: "en", hostId: "a", hostName: "A" });
    manager.joinRoom(room.id, "b", "B");
    expect(manager.listPublicRooms()).toHaveLength(0);
  });
});

describe("joinRoom", () => {
  it("lets a second player join and starts the round", () => {
    const room = manager.createRoom({ visibility: "private", language: "en", hostId: "a", hostName: "A" });
    const joined = okRoom(manager.joinRoom(room.id, "b", "B"));
    expect(joined.players).toHaveLength(2);
    expect(joined.status).toBe("playing");
    expect(joined.round?.status).toBe("playing");
    expect(joined.round?.activePlayerId).toBe("a");
  });

  it("returns not-found for an unknown room", () => {
    expect(errCode(manager.joinRoom("nope", "b", "B"))).toBe("not-found");
  });

  it("rejects joining a full room", () => {
    const room = manager.createRoom({ visibility: "public", language: "en", hostId: "a", hostName: "A" });
    manager.joinRoom(room.id, "b", "B");
    expect(errCode(manager.joinRoom(room.id, "c", "C"))).toBe("room-unavailable");
  });

  it("is idempotent for a player already in the room", () => {
    const room = manager.createRoom({ visibility: "public", language: "en", hostId: "a", hostName: "A" });
    expect(okRoom(manager.joinRoom(room.id, "a", "A")).players).toHaveLength(1);
  });
});

describe("joinRandom", () => {
  it("joins an eligible public waiting room", () => {
    manager.createRoom({ visibility: "public", language: "en", hostId: "a", hostName: "A" });
    expect(okRoom(manager.joinRandom("b", "B")).players).toHaveLength(2);
  });

  it("reports when no public rooms are available", () => {
    manager.createRoom({ visibility: "private", language: "en", hostId: "a", hostName: "A" });
    expect(errCode(manager.joinRandom("b", "B"))).toBe("no-rooms");
  });
});

describe("guess", () => {
  it("processes a guess through the active player", () => {
    const room = manager.createRoom({ visibility: "public", language: "en", hostId: "a", hostName: "A" });
    manager.joinRoom(room.id, "b", "B");
    const word = manager.getRoom(room.id)?.round?.word ?? "";
    const result = manager.guess(room.id, "a", word[0] ?? "x");
    expect(result.ok).toBe(true);
  });

  it("rejects a guess in an unknown room", () => {
    expect(errCode(manager.guess("nope", "a", "x"))).toBe("not-found");
  });

  it("rejects an out-of-turn guess", () => {
    const room = manager.createRoom({ visibility: "public", language: "en", hostId: "a", hostName: "A" });
    manager.joinRoom(room.id, "b", "B");
    expect(errCode(manager.guess(room.id, "b", "q"))).toBe("rejected");
  });

  it("rejects a guess when there is no active round", () => {
    const room = manager.createRoom({ visibility: "public", language: "en", hostId: "a", hostName: "A" });
    expect(errCode(manager.guess(room.id, "a", "x"))).toBe("no-round");
  });

  it("marks the room finished when the round is lost", () => {
    const room = manager.createRoom({ visibility: "public", language: "en", hostId: "a", hostName: "A" });
    manager.joinRoom(room.id, "b", "B");
    const word = manager.getRoom(room.id)?.round?.word ?? "";
    // Feed wrong letters alternating turns until loss.
    const wrong = "zxqkjw".split("").filter((l) => !word.includes(l));
    let player = "a";
    for (const letter of wrong) {
      manager.guess(room.id, player, letter);
      player = player === "a" ? "b" : "a";
    }
    expect(manager.getRoom(room.id)?.status).toBe("finished");
  });
});

describe("rematch", () => {
  it("starts a new round preserving the language after a finish", () => {
    const room = manager.createRoom({ visibility: "public", language: "nl", hostId: "a", hostName: "A" });
    manager.joinRoom(room.id, "b", "B");
    // Force finish by winning quickly: reveal whole word for the active player.
    const word = manager.getRoom(room.id)?.round?.word ?? "";
    let player = "a";
    for (const letter of new Set(word)) {
      manager.guess(room.id, player, letter);
      player = player === "a" ? "b" : "a";
    }
    expect(manager.getRoom(room.id)?.status).toBe("finished");
    const rematched = okRoom(manager.rematch(room.id));
    expect(rematched.status).toBe("playing");
    expect(rematched.language).toBe("nl");
    expect(rematched.round?.status).toBe("playing");
  });

  it("returns not-found for an unknown room", () => {
    expect(errCode(manager.rematch("nope"))).toBe("not-found");
  });

  it("refuses a rematch when the room is not finished", () => {
    const room = manager.createRoom({ visibility: "public", language: "en", hostId: "a", hostName: "A" });
    expect(errCode(manager.rematch(room.id))).toBe("not-finished");
  });
});

describe("leaveRoom", () => {
  it("returns the room to waiting when one player leaves an active room", () => {
    const room = manager.createRoom({ visibility: "public", language: "en", hostId: "a", hostName: "A" });
    manager.joinRoom(room.id, "b", "B");
    manager.leaveRoom(room.id, "b");
    const after = manager.getRoom(room.id);
    expect(after?.players).toHaveLength(1);
    expect(after?.status).toBe("waiting");
    expect(after?.round).toBeNull();
  });

  it("deletes the room when the last player leaves", () => {
    const room = manager.createRoom({ visibility: "public", language: "en", hostId: "a", hostName: "A" });
    manager.leaveRoom(room.id, "a");
    expect(manager.getRoom(room.id)).toBeUndefined();
  });

  it("ignores leaving an unknown room", () => {
    expect(() => manager.leaveRoom("nope", "a")).not.toThrow();
  });

  it("ignores a player who is not in the room", () => {
    const room = manager.createRoom({ visibility: "public", language: "en", hostId: "a", hostName: "A" });
    manager.leaveRoom(room.id, "ghost");
    expect(manager.getRoom(room.id)?.players).toHaveLength(1);
  });
});

describe("default dependencies", () => {
  it("works with generated ids and real randomness", () => {
    const auto = new RoomManager({ baseUrl: "http://localhost:3000" });
    const room = auto.createRoom({ visibility: "public", language: "en", hostId: "a", hostName: "A" });
    expect(room.id).toMatch(/^[A-Z0-9]+$/);
    const joined = okRoom(auto.joinRoom(room.id, "b", "B"));
    expect((joined.round?.word.length ?? 0)).toBeGreaterThan(0);
    expect(errCode(auto.joinRandom("c", "C"))).toBe("no-rooms");
  });
});

describe("toView", () => {
  it("hides the secret word while the round is in progress", () => {
    const room = manager.createRoom({ visibility: "public", language: "en", hostId: "a", hostName: "A" });
    manager.joinRoom(room.id, "b", "B");
    const view = manager.toView(manager.getRoom(room.id)!);
    expect(view.round?.word).toBeNull();
    expect(view.round?.masked).toMatch(/^_+$/);
    expect(view.round?.maxWrongAttempts).toBe(6);
    expect(view.url).toBe("http://localhost:3000/?room=room1");
  });

  it("reveals the word once the round is finished", () => {
    const room = manager.createRoom({ visibility: "public", language: "en", hostId: "a", hostName: "A" });
    manager.joinRoom(room.id, "b", "B");
    const word = manager.getRoom(room.id)?.round?.word ?? "";
    let player = "a";
    for (const letter of new Set(word)) {
      manager.guess(room.id, player, letter);
      player = player === "a" ? "b" : "a";
    }
    const view = manager.toView(manager.getRoom(room.id)!);
    expect(view.round?.word).toBe(word);
  });

  it("renders a waiting room with no round", () => {
    const room = manager.createRoom({ visibility: "public", language: "en", hostId: "a", hostName: "A" });
    const view = manager.toView(room);
    expect(view.round).toBeNull();
    expect(view.status).toBe("waiting");
  });
});
