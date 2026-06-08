import { initialState, reduce, type ClientState } from "./state.js";
import { render, type Actions } from "./dom.js";
import { roomIdFromSearch } from "./links.js";
import type { ClientMessage, ServerMessage } from "../shared/protocol.js";

const root = document.getElementById("app");
if (!root) {
  throw new Error("Missing #app root element");
}

let state: ClientState = initialState();
const pendingName = "Outlaw";

const wsUrl = `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}`;
const socket = new WebSocket(wsUrl);

function send(message: ClientMessage): void {
  if (socket.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify(message));
  }
}

const actions: Actions = {
  refreshLobby: () => send({ type: "lobby" }),
  createRoom: (visibility, language, name) =>
    send({ type: "create", visibility, language, name }),
  joinRandom: (name) => send({ type: "joinRandom", name }),
  joinById: (roomId, name) => send({ type: "join", roomId, name }),
  guess: (letter) => send({ type: "guess", letter }),
  rematch: () => send({ type: "rematch" }),
  leave: () => send({ type: "leave" }),
};

function paint(): void {
  render(root as HTMLElement, state, actions);
}

socket.addEventListener("open", () => {
  const roomId = roomIdFromSearch(location.search);
  if (roomId) {
    send({ type: "join", roomId, name: pendingName });
  } else {
    send({ type: "lobby" });
  }
});

socket.addEventListener("message", (event) => {
  const message = JSON.parse(event.data as string) as ServerMessage;
  state = reduce(state, message);
  paint();
});

document.addEventListener("keydown", (event) => {
  if (state.screen === "playing" && /^[a-z]$/i.test(event.key)) {
    actions.guess(event.key.toLowerCase());
  }
});

paint();
