// Shared models used across client and server

export type Visibility = 'public' | 'private';
export type Language = 'dutch' | 'english';
export type RoomStatus = 'waiting' | 'playing' | 'finished';
export type RoundResult = 'win' | 'loss' | null;

export interface Player {
  id: string;
  name: string;
}

export interface Round {
  word: string;
  revealed: number[];        // indices revealed so far
  guessedLetters: string[];  // all guessed letters in order
  wrongGuesses: string[];    // incorrect letters
  maxWrong: number;
  result: RoundResult;
  activePlayerId: string | null; // whose turn it is
}

export interface Room {
  id: string;
  visibility: Visibility;
  language: Language;
  status: RoomStatus;
  players: Player[];
  maxPlayers: number;
  round: Round | null;
  createdAt: number;
}

export interface LobbyRoom {
  id: string;
  language: Language;
  playerCount: number;
  maxPlayers: number;
  createdAt: number;
}

// Socket event types
export interface ServerToClientEvents {
  'room:state': (room: Room) => void;
  'room:joined': (room: Room) => void;
  'room:left': () => void;
  'room:unavailable': (message: string) => void;
  'lobby:update': (rooms: LobbyRoom[]) => void;
  'guess:result': (result: { correct: boolean; letter: string; round: Round }) => void;
  'guess:rejected': (reason: string) => void;
  'round:end': (result: { result: RoundResult; word: string; round: Round }) => void;
  'error': (message: string) => void;
}

export interface ClientToServerEvents {
  'lobby:subscribe': () => void;
  'lobby:unsubscribe': () => void;
  'room:create': (options: { visibility: Visibility; language: Language }) => void;
  'room:join': (roomId: string) => void;
  'room:joinRandom': () => void;
  'room:leave': () => void;
  'guess:submit': (letter: string) => void;
  'round:rematch': () => void;
}

export const MAX_WRONG_GUESSES = 6;
export const MAX_PLAYERS_PER_ROOM = 2;
