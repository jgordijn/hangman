export type RoomVisibility = "public" | "private";
export type RoomStatus = "waiting" | "playing" | "finished";
export type Language = "en" | "nl";
export type GameStatus = "waiting" | "playing" | "won" | "lost";

export interface Player {
  id: string;
  name: string;
}

export interface RoundState {
  word: string;
  revealed: string[];
  guesses: string[];
  wrongGuesses: string[];
  maxWrongGuesses: number;
  status: GameStatus;
  activePlayerId: string | null;
  winner: "players" | "outlaw" | null;
}

export interface Room {
  id: string;
  label: string;
  visibility: RoomVisibility;
  language: Language;
  status: RoomStatus;
  players: Player[];
  createdAt: number;
  shareUrl: string;
  round: RoundState | null;
}

export interface LobbyRoom {
  id: string;
  label: string;
  language: Language;
  players: number;
  capacity: 2;
  shareUrl: string;
}
