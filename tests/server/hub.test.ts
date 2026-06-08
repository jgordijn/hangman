import { describe, it, expect, beforeEach } from "vitest";
import { GameHub } from "../../src/server/hub.js";
import { RoomManager } from "../../src/server/roomManager.js";
import type { ServerMessage } from "../../src/shared/protocol.js";

class FakeConn {
  messages: ServerMessage[] = [];
  constructor(public id: string) {}
  send = (msg: ServerMessage): void => {
    this.messages.push(msg);
  };
  last(): ServerMessage | undefined {
    return this.messages[this.messages.length - 1];
  }
  ofType(type: ServerMessage["type"]): ServerMessage[] {
    return this.messages.filter((m) => m.type === type);
  }
}

let hub: GameHub;
let counter: number;

beforeEach(() => {
  counter = 0;
  const manager = new RoomManager({
    baseUrl: "http://localhost:3000",
    generateId: () => `room${++counter}`,
    random: () => 0,
  });
  hub = new GameHub(manager);
});

function connect(id: string): FakeConn {
  const conn = new FakeConn(id);
  hub.connect(conn);
  return conn;
}

describe("connect", () => {
  it("sends the current lobby to a new connection", () => {
    const a = connect("a");
    expect(a.last()).toEqual({ type: "lobby", rooms: [] });
  });
});

describe("create + join flow", () => {
  it("creates a room and reports it to the host", () => {
    const a = connect("a");
    hub.handle("a", { type: "create", visibility: "public", language: "en", name: "Ann" });
    const room = a.ofType("room").at(-1);
    expect(room).toBeDefined();
    if (room?.type !== "room") throw new Error("expected room");
    expect(room.you).toBe("a");
    expect(room.room.status).toBe("waiting");
  });

  it("broadcasts lobby updates to waiting connections when a public room appears", () => {
    const lurker = connect("l");
    connect("a");
    hub.handle("a", { type: "create", visibility: "public", language: "en", name: "Ann" });
    const lobby = lurker.ofType("lobby").at(-1);
    if (lobby?.type !== "lobby") throw new Error("expected lobby");
    expect(lobby.rooms).toHaveLength(1);
  });

  it("does not advertise private rooms in the lobby", () => {
    const lurker = connect("l");
    connect("a");
    hub.handle("a", { type: "create", visibility: "private", language: "en", name: "Ann" });
    const lobby = lurker.ofType("lobby").at(-1);
    if (lobby?.type !== "lobby") throw new Error("expected lobby");
    expect(lobby.rooms).toHaveLength(0);
  });

  it("joins a room by id and pushes the playing state to both players", () => {
    const a = connect("a");
    const b = connect("b");
    hub.handle("a", { type: "create", visibility: "public", language: "en", name: "Ann" });
    hub.handle("b", { type: "join", roomId: "room1", name: "Bob" });
    const aRoom = a.ofType("room").at(-1);
    const bRoom = b.ofType("room").at(-1);
    if (aRoom?.type !== "room" || bRoom?.type !== "room") throw new Error("expected rooms");
    expect(aRoom.room.status).toBe("playing");
    expect(bRoom.room.status).toBe("playing");
    expect(bRoom.you).toBe("b");
  });

  it("reports an error when joining a missing room", () => {
    const b = connect("b");
    hub.handle("b", { type: "join", roomId: "ghost", name: "Bob" });
    const err = b.ofType("error").at(-1);
    if (err?.type !== "error") throw new Error("expected error");
    expect(err.code).toBe("not-found");
  });
});

describe("join random", () => {
  it("places a player into an available public room", () => {
    connect("a");
    hub.handle("a", { type: "create", visibility: "public", language: "en", name: "Ann" });
    const b = connect("b");
    hub.handle("b", { type: "joinRandom", name: "Bob" });
    const bRoom = b.ofType("room").at(-1);
    if (bRoom?.type !== "room") throw new Error("expected room");
    expect(bRoom.room.players).toHaveLength(2);
  });

  it("reports no availability when there are no public rooms", () => {
    const b = connect("b");
    hub.handle("b", { type: "joinRandom", name: "Bob" });
    const err = b.ofType("error").at(-1);
    if (err?.type !== "error") throw new Error("expected error");
    expect(err.code).toBe("no-rooms");
  });
});

describe("guessing", () => {
  function startGame(): { a: FakeConn; b: FakeConn; word: string } {
    const a = connect("a");
    const b = connect("b");
    hub.handle("a", { type: "create", visibility: "public", language: "en", name: "Ann" });
    hub.handle("b", { type: "join", roomId: "room1", name: "Bob" });
    const room = a.ofType("room").at(-1);
    if (room?.type !== "room") throw new Error("expected room");
    // masked is all underscores; derive nothing — read word via a correct guess loop instead.
    return { a, b, word: "horse" };
  }

  it("broadcasts guess results to both players", () => {
    const { a, b, word } = startGame();
    hub.handle("a", { type: "guess", letter: word[0]! });
    const aRoom = a.ofType("room").at(-1);
    const bRoom = b.ofType("room").at(-1);
    if (aRoom?.type !== "room" || bRoom?.type !== "room") throw new Error("expected rooms");
    expect(aRoom.room.round?.guessedLetters).toContain(word[0]);
    expect(bRoom.room.round?.guessedLetters).toContain(word[0]);
  });

  it("sends an error for an out-of-turn guess", () => {
    const { b } = startGame();
    hub.handle("b", { type: "guess", letter: "z" });
    const err = b.ofType("error").at(-1);
    if (err?.type !== "error") throw new Error("expected error");
    expect(err.code).toBe("rejected");
  });

  it("rejects guesses from a connection not in a room", () => {
    const c = connect("c");
    hub.handle("c", { type: "guess", letter: "a" });
    const err = c.ofType("error").at(-1);
    if (err?.type !== "error") throw new Error("expected error");
    expect(err.code).toBe("no-room");
  });
});

describe("rematch and leave", () => {
  it("starts a new round on rematch after a finished game", () => {
    const a = connect("a");
    connect("b");
    hub.handle("a", { type: "create", visibility: "public", language: "en", name: "Ann" });
    hub.handle("b", { type: "join", roomId: "room1", name: "Bob" });
    // win the round (word = horse, unique letters h,o,r,s,e)
    let player = "a";
    for (const letter of new Set("horse")) {
      hub.handle(player, { type: "guess", letter });
      player = player === "a" ? "b" : "a";
    }
    hub.handle("a", { type: "rematch" });
    const room = a.ofType("room").at(-1);
    if (room?.type !== "room") throw new Error("expected room");
    expect(room.room.status).toBe("playing");
  });

  it("reports an error when rematch is not allowed", () => {
    const a = connect("a");
    connect("b");
    hub.handle("a", { type: "create", visibility: "public", language: "en", name: "Ann" });
    hub.handle("b", { type: "join", roomId: "room1", name: "Bob" });
    hub.handle("a", { type: "rematch" });
    const err = a.ofType("error").at(-1);
    if (err?.type !== "error") throw new Error("expected error");
    expect(err.code).toBe("not-finished");
  });

  it("ignores rematch from a connection without a room", () => {
    const c = connect("c");
    hub.handle("c", { type: "rematch" });
    const err = c.ofType("error").at(-1);
    if (err?.type !== "error") throw new Error("expected error");
    expect(err.code).toBe("no-room");
  });

  it("returns a leaving player to the saloon and updates the other player", () => {
    const a = connect("a");
    const b = connect("b");
    hub.handle("a", { type: "create", visibility: "public", language: "en", name: "Ann" });
    hub.handle("b", { type: "join", roomId: "room1", name: "Bob" });
    hub.handle("b", { type: "leave" });
    expect(b.ofType("left").length).toBeGreaterThan(0);
    const aRoom = a.ofType("room").at(-1);
    if (aRoom?.type !== "room") throw new Error("expected room");
    expect(aRoom.room.status).toBe("waiting");
  });

  it("treats leave from a connection without a room as a no-op returning to saloon", () => {
    const c = connect("c");
    hub.handle("c", { type: "leave" });
    expect(c.ofType("left").length).toBeGreaterThan(0);
  });
});

describe("disconnect", () => {
  it("removes a player from their room and notifies the other player", () => {
    const a = connect("a");
    const b = connect("b");
    hub.handle("a", { type: "create", visibility: "public", language: "en", name: "Ann" });
    hub.handle("b", { type: "join", roomId: "room1", name: "Bob" });
    hub.disconnect("b");
    const aRoom = a.ofType("room").at(-1);
    if (aRoom?.type !== "room") throw new Error("expected room");
    expect(aRoom.room.players).toHaveLength(1);
  });

  it("handles disconnect for an unknown connection", () => {
    expect(() => hub.disconnect("nobody")).not.toThrow();
  });

  it("ignores messages from an unregistered connection", () => {
    expect(() => hub.handle("ghost", { type: "lobby" })).not.toThrow();
  });

  it("deletes a room when the lone host leaves", () => {
    const a = connect("a");
    hub.handle("a", { type: "create", visibility: "public", language: "en", name: "Ann" });
    hub.handle("a", { type: "leave" });
    expect(a.ofType("left").length).toBeGreaterThan(0);
    // Lobby is empty again now that the room is gone.
    const lobby = a.ofType("lobby").at(-1);
    if (lobby?.type !== "lobby") throw new Error("expected lobby");
    expect(lobby.rooms).toHaveLength(0);
  });

  it("handles disconnect for a lobby connection without a room", () => {
    connect("a");
    expect(() => hub.disconnect("a")).not.toThrow();
  });
});

describe("requestLobby", () => {
  it("returns the current lobby on demand", () => {
    const a = connect("a");
    hub.handle("a", { type: "lobby" });
    expect(a.ofType("lobby").length).toBeGreaterThanOrEqual(2);
  });
});
