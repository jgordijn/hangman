import type { LobbyRoom, RoomView } from "../shared/models.js";
import type { ServerMessage } from "../shared/protocol.js";

export type Screen = "saloon" | "waiting" | "playing" | "finished";

export interface ClientState {
  screen: Screen;
  you: string | null;
  lobby: LobbyRoom[];
  room: RoomView | null;
  error: string | null;
  lastGuess: "correct" | "wrong" | null;
}

export function initialState(): ClientState {
  return {
    screen: "saloon",
    you: null,
    lobby: [],
    room: null,
    error: null,
    lastGuess: null,
  };
}

/** Map a room status to the screen the player should see. */
function screenFor(room: RoomView): Screen {
  switch (room.status) {
    case "waiting":
      return "waiting";
    case "playing":
      return "playing";
    case "finished":
      return "finished";
  }
}

function detectGuessOutcome(
  previous: RoomView | null,
  next: RoomView,
): "correct" | "wrong" | null {
  const prevRound = previous?.round;
  const nextRound = next.round;
  if (!prevRound || !nextRound) {
    return null;
  }
  if (nextRound.guessedLetters.length > prevRound.guessedLetters.length) {
    return "correct";
  }
  if (nextRound.wrongLetters.length > prevRound.wrongLetters.length) {
    return "wrong";
  }
  return null;
}

/** Pure reducer: fold a server message into the next client state. */
export function reduce(state: ClientState, message: ServerMessage): ClientState {
  switch (message.type) {
    case "lobby":
      return { ...state, lobby: message.rooms, lastGuess: null };
    case "room":
      return {
        ...state,
        you: message.you,
        room: message.room,
        screen: screenFor(message.room),
        error: null,
        lastGuess: detectGuessOutcome(state.room, message.room),
      };
    case "left":
      return {
        ...state,
        room: null,
        screen: "saloon",
        lastGuess: null,
      };
    case "error":
      return { ...state, error: message.message, lastGuess: null };
  }
}

/** Whether it is currently this player's turn to guess. */
export function isMyTurn(state: ClientState): boolean {
  const round = state.room?.round;
  if (!round) {
    return false;
  }
  return round.activePlayerId === state.you;
}

/** Whether a rematch can be started from the current room. */
export function canRematch(state: ClientState): boolean {
  return state.room?.status === "finished";
}

/** Themed, western-flavoured status copy describing the current state. */
export function statusMessage(state: ClientState): string {
  const room = state.room;
  if (!room) {
    return "Pull up a chair in the saloon and pick a table, partner.";
  }
  if (room.status === "waiting") {
    return "Waiting on a challenger to mosey on in...";
  }
  const round = room.round;
  if (room.status === "finished" && round) {
    if (round.status === "won") {
      return "Yeehaw! You sprung the outlaw free — the word is saved!";
    }
    return `The rope got 'em. The word was "${round.word}".`;
  }
  if (isMyTurn(state)) {
    return "It's your draw — call out a letter.";
  }
  return "Hold steady — it's your partner's turn.";
}
