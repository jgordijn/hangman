import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  ClientMessage,
  Language,
  PublicRoomSummary,
  RoomView,
  ServerMessage,
  Visibility,
} from '@hangman/shared';

export type ConnectionStatus = 'connecting' | 'open' | 'closed';

export interface GameConnection {
  status: ConnectionStatus;
  lobby: PublicRoomSummary[];
  room: RoomView | null;
  error: string | null;
  dismissError: () => void;
  createRoom: (visibility: Visibility, language: Language) => void;
  joinRandom: () => void;
  joinRoom: (roomId: string) => void;
  guess: (letter: string) => void;
  rematch: () => void;
  leave: () => void;
}

const ROOM_PATH = /^\/room\/([^/]+)$/i;

function roomIdFromUrl(): string | null {
  const match = ROOM_PATH.exec(window.location.pathname);
  return match ? match[1] : null;
}

function socketUrl(): string {
  const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws';
  return `${protocol}://${window.location.host}/ws`;
}

export function useGameConnection(): GameConnection {
  const [status, setStatus] = useState<ConnectionStatus>('connecting');
  const [lobby, setLobby] = useState<PublicRoomSummary[]>([]);
  const [room, setRoom] = useState<RoomView | null>(null);
  const [error, setError] = useState<string | null>(null);

  const socketRef = useRef<WebSocket | null>(null);
  const reconnectRef = useRef<number | null>(null);

  const send = useCallback((message: ClientMessage) => {
    const socket = socketRef.current;
    if (socket && socket.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify(message));
    }
  }, []);

  const announceIntent = useCallback(() => {
    const roomId = roomIdFromUrl();
    if (roomId) send({ type: 'joinRoom', roomId });
    else send({ type: 'subscribeLobby' });
  }, [send]);

  useEffect(() => {
    let disposed = false;

    const connect = () => {
      setStatus('connecting');
      const socket = new WebSocket(socketUrl());
      socketRef.current = socket;

      socket.onopen = () => {
        if (disposed) return;
        setStatus('open');
        announceIntent();
      };

      socket.onmessage = (event) => {
        const message = JSON.parse(event.data as string) as ServerMessage;
        switch (message.type) {
          case 'lobby':
            setRoom(null);
            setLobby(message.rooms);
            if (window.location.pathname !== '/') {
              window.history.pushState({}, '', '/');
            }
            break;
          case 'roomState':
            setRoom(message.room);
            if (window.location.pathname !== `/room/${message.room.id}`) {
              window.history.pushState({}, '', `/room/${message.room.id}`);
            }
            break;
          case 'leftRoom':
            setRoom(null);
            break;
          case 'error':
            setError(message.message);
            if (message.code === 'room_not_found' || message.code === 'room_full') {
              window.history.pushState({}, '', '/');
              send({ type: 'subscribeLobby' });
            }
            break;
        }
      };

      socket.onclose = () => {
        if (disposed) return;
        setStatus('closed');
        reconnectRef.current = window.setTimeout(connect, 1500);
      };

      socket.onerror = () => socket.close();
    };

    connect();

    return () => {
      disposed = true;
      if (reconnectRef.current) window.clearTimeout(reconnectRef.current);
      socketRef.current?.close();
    };
  }, [announceIntent, send]);

  const dismissError = useCallback(() => setError(null), []);
  const createRoom = useCallback(
    (visibility: Visibility, language: Language) =>
      send({ type: 'createRoom', visibility, language }),
    [send],
  );
  const joinRandom = useCallback(() => send({ type: 'joinRandom' }), [send]);
  const joinRoom = useCallback((roomId: string) => send({ type: 'joinRoom', roomId }), [send]);
  const guess = useCallback((letter: string) => send({ type: 'guess', letter }), [send]);
  const rematch = useCallback(() => send({ type: 'rematch' }), [send]);
  const leave = useCallback(() => send({ type: 'leave' }), [send]);

  return {
    status,
    lobby,
    room,
    error,
    dismissError,
    createRoom,
    joinRandom,
    joinRoom,
    guess,
    rematch,
    leave,
  };
}
