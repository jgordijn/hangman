import type { Language, LobbyRoom, RoomView, Visibility } from "./models.js";

/** Messages sent from a browser client to the server. */
export type ClientMessage =
  | { type: "lobby" }
  | { type: "create"; visibility: Visibility; language: Language; name: string }
  | { type: "join"; roomId: string; name: string }
  | { type: "joinRandom"; name: string }
  | { type: "guess"; letter: string }
  | { type: "rematch" }
  | { type: "leave" };

/** Messages sent from the server to a browser client. */
export type ServerMessage =
  | { type: "lobby"; rooms: LobbyRoom[] }
  | { type: "room"; room: RoomView; you: string }
  | { type: "left" }
  | { type: "error"; code: string; message: string };
