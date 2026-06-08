import { useEffect, useMemo, useReducer, useRef } from 'react';
import type { Language, Visibility } from '../shared/models.js';
import { createConnection, websocketUrl, type Connection } from './connection.js';
import { reduce, initialState, type AppState } from './state.js';

export interface CreateRoomInput {
  visibility: Visibility;
  language: Language;
  name?: string;
}

export interface GameClient {
  state: AppState;
  createRoom(input: CreateRoomInput): void;
  joinRoom(roomId: string, name?: string): void;
  joinRandom(name?: string): void;
  refreshLobby(): void;
  guess(letter: string): void;
  rematch(): void;
  leave(): void;
  clearError(): void;
}

/** React hook that owns the socket connection and the derived view state. */
export function useGameClient(): GameClient {
  const [state, dispatch] = useReducer(reduce, initialState);
  const connectionRef = useRef<Connection | null>(null);

  useEffect(() => {
    const connection = createConnection(websocketUrl(window.location), dispatch);
    connectionRef.current = connection;
    return () => connection.close();
  }, []);

  return useMemo<GameClient>(() => {
    const send = (message: Parameters<Connection['send']>[0]) =>
      connectionRef.current?.send(message);
    return {
      state,
      createRoom: ({ visibility, language, name }) =>
        send({ type: 'create-room', visibility, language, name }),
      joinRoom: (roomId, name) => send({ type: 'join-room', roomId, name }),
      joinRandom: (name) => send({ type: 'join-random', name }),
      refreshLobby: () => send({ type: 'list-rooms' }),
      guess: (letter) => send({ type: 'guess', letter }),
      rematch: () => send({ type: 'rematch' }),
      leave: () => send({ type: 'leave-room' }),
      clearError: () => dispatch({ type: 'clear-error' }),
    };
  }, [state]);
}
