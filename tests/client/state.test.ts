import { describe, it, expect } from "vitest";
import {
  initialState,
  reduce,
  isMyTurn,
  canRematch,
  statusMessage,
  type ClientState,
} from "../../src/client/state.js";
import type { RoomView } from "../../src/shared/models.js";
import type { ServerMessage } from "../../src/shared/protocol.js";

function roomView(overrides: Partial<RoomView> = {}): RoomView {
  return {
    id: "room1",
    visibility: "public",
    language: "en",
    status: "playing",
    players: [
      { id: "a", name: "Ann", connected: true },
      { id: "b", name: "Bob", connected: true },
    ],
    url: "http://localhost:3000/?room=room1",
    round: {
      masked: "_____",
      word: null,
      guessedLetters: [],
      wrongLetters: [],
      wrongCount: 0,
      maxWrongAttempts: 6,
      status: "playing",
      activePlayerId: "a",
    },
    ...overrides,
  };
}

describe("initialState", () => {
  it("starts in the saloon with no room", () => {
    const state = initialState();
    expect(state.screen).toBe("saloon");
    expect(state.room).toBeNull();
    expect(state.you).toBeNull();
    expect(state.lobby).toEqual([]);
    expect(state.lastGuess).toBeNull();
  });
});

describe("reduce", () => {
  it("updates the lobby list while in the saloon", () => {
    const msg: ServerMessage = {
      type: "lobby",
      rooms: [{ id: "room1", language: "en", playerCount: 1, url: "u" }],
    };
    const state = reduce(initialState(), msg);
    expect(state.lobby).toHaveLength(1);
    expect(state.screen).toBe("saloon");
  });

  it("does not switch back to the saloon on a lobby update while in a room", () => {
    let state = reduce(initialState(), { type: "room", room: roomView(), you: "a" });
    state = reduce(state, { type: "lobby", rooms: [] });
    expect(state.screen).toBe("playing");
    expect(state.lastGuess).toBeNull();
  });

  it("moves to the waiting screen for a waiting room", () => {
    const state = reduce(initialState(), {
      type: "room",
      room: roomView({ status: "waiting", round: null }),
      you: "a",
    });
    expect(state.screen).toBe("waiting");
    expect(state.you).toBe("a");
  });

  it("moves to the playing screen for an active room", () => {
    const state = reduce(initialState(), { type: "room", room: roomView(), you: "a" });
    expect(state.screen).toBe("playing");
  });

  it("moves to the finished screen when a round ends", () => {
    const room = roomView({
      status: "finished",
      round: {
        masked: "horse",
        word: "horse",
        guessedLetters: ["h", "o", "r", "s", "e"],
        wrongLetters: [],
        wrongCount: 0,
        maxWrongAttempts: 6,
        status: "won",
        activePlayerId: null,
      },
    });
    const state = reduce(initialState(), { type: "room", room, you: "a" });
    expect(state.screen).toBe("finished");
  });

  it("returns to the saloon and clears the room on leave", () => {
    let state = reduce(initialState(), { type: "room", room: roomView(), you: "a" });
    state = reduce(state, { type: "left" });
    expect(state.screen).toBe("saloon");
    expect(state.room).toBeNull();
    expect(state.lastGuess).toBeNull();
  });

  it("records an error message", () => {
    const state = reduce(initialState(), {
      type: "error",
      code: "no-rooms",
      message: "No public rooms are available right now.",
    });
    expect(state.error).toBe("No public rooms are available right now.");
    expect(state.lastGuess).toBeNull();
  });

  it("clears a prior error when a room update arrives", () => {
    let state: ClientState = {
      ...initialState(),
      error: "old error",
    };
    state = reduce(state, { type: "room", room: roomView(), you: "a" });
    expect(state.error).toBeNull();
  });

  it("detects a correct guess outcome from room deltas", () => {
    let state = reduce(initialState(), { type: "room", room: roomView(), you: "a" });
    const next = roomView({
      round: {
        masked: "h____",
        word: null,
        guessedLetters: ["h"],
        wrongLetters: [],
        wrongCount: 0,
        maxWrongAttempts: 6,
        status: "playing",
        activePlayerId: "b",
      },
    });
    state = reduce(state, { type: "room", room: next, you: "a" });
    expect(state.lastGuess).toBe("correct");
  });

  it("detects a wrong guess outcome from room deltas", () => {
    let state = reduce(initialState(), { type: "room", room: roomView(), you: "a" });
    const next = roomView({
      round: {
        masked: "_____",
        word: null,
        guessedLetters: [],
        wrongLetters: ["z"],
        wrongCount: 1,
        maxWrongAttempts: 6,
        status: "playing",
        activePlayerId: "b",
      },
    });
    state = reduce(state, { type: "room", room: next, you: "a" });
    expect(state.lastGuess).toBe("wrong");
  });

  it("leaves lastGuess null when letters do not change", () => {
    let state = reduce(initialState(), { type: "room", room: roomView(), you: "a" });
    state = reduce(state, { type: "room", room: roomView(), you: "a" });
    expect(state.lastGuess).toBeNull();
  });

  it("leaves lastGuess null when prior round is missing", () => {
    const state = reduce(
      { ...initialState(), room: roomView({ status: "waiting", round: null }) },
      { type: "room", room: roomView(), you: "a" },
    );
    expect(state.lastGuess).toBeNull();
  });
});

describe("isMyTurn", () => {
  it("is true when the active player is you", () => {
    const state = reduce(initialState(), { type: "room", room: roomView(), you: "a" });
    expect(isMyTurn(state)).toBe(true);
  });

  it("is false when it is the other player's turn", () => {
    const state = reduce(initialState(), { type: "room", room: roomView(), you: "b" });
    expect(isMyTurn(state)).toBe(false);
  });

  it("is false when there is no room", () => {
    expect(isMyTurn(initialState())).toBe(false);
  });

  it("is false when the room has no active round", () => {
    const state = reduce(initialState(), {
      type: "room",
      room: roomView({ status: "waiting", round: null }),
      you: "a",
    });
    expect(isMyTurn(state)).toBe(false);
  });
});

describe("canRematch", () => {
  it("is true on a finished room", () => {
    const room = roomView({ status: "finished" });
    const state = reduce(initialState(), { type: "room", room, you: "a" });
    expect(canRematch(state)).toBe(true);
  });

  it("is false during play", () => {
    const state = reduce(initialState(), { type: "room", room: roomView(), you: "a" });
    expect(canRematch(state)).toBe(false);
  });

  it("is false with no room", () => {
    expect(canRematch(initialState())).toBe(false);
  });
});

describe("statusMessage", () => {
  it("prompts to pick a saloon table when idle", () => {
    expect(statusMessage(initialState())).toMatch(/saloon/i);
  });

  it("asks the host to wait for a challenger when waiting", () => {
    const state = reduce(initialState(), {
      type: "room",
      room: roomView({ status: "waiting", round: null }),
      you: "a",
    });
    expect(statusMessage(state)).toMatch(/waiting|challenger/i);
  });

  it("announces your turn during play", () => {
    const state = reduce(initialState(), { type: "room", room: roomView(), you: "a" });
    expect(statusMessage(state)).toMatch(/your (draw|turn)/i);
  });

  it("announces the opponent's turn during play", () => {
    const state = reduce(initialState(), { type: "room", room: roomView(), you: "b" });
    expect(statusMessage(state)).toMatch(/partner|opponent|their/i);
  });

  it("celebrates a win", () => {
    const room = roomView({
      status: "finished",
      round: {
        masked: "horse",
        word: "horse",
        guessedLetters: ["h", "o", "r", "s", "e"],
        wrongLetters: [],
        wrongCount: 0,
        maxWrongAttempts: 6,
        status: "won",
        activePlayerId: null,
      },
    });
    const state = reduce(initialState(), { type: "room", room, you: "a" });
    expect(statusMessage(state)).toMatch(/saved|win|free/i);
  });

  it("laments a loss and reveals the word", () => {
    const room = roomView({
      status: "finished",
      round: {
        masked: "h_rse",
        word: "horse",
        guessedLetters: ["h", "r", "s", "e"],
        wrongLetters: ["z", "x", "q", "k", "j", "w"],
        wrongCount: 6,
        maxWrongAttempts: 6,
        status: "lost",
        activePlayerId: null,
      },
    });
    const state = reduce(initialState(), { type: "room", room, you: "a" });
    expect(statusMessage(state)).toMatch(/horse/i);
  });
});
