import { useEffect, useRef, useState } from 'react';
import { useGameClient } from './useGameClient.js';
import { Lobby } from './Lobby.js';
import { Room } from './Room.js';
import { ErrorBanner, parseRoomRef } from './components.js';

function roomIdFromPath(pathname: string): string | null {
  const match = pathname.match(/^\/room\/([^/?#]+)/);
  return match ? match[1] : null;
}

export function App() {
  const client = useGameClient();
  const [name, setName] = useState(
    () => globalThis.localStorage?.getItem('gg-handle') ?? '',
  );
  const autoJoined = useRef(false);

  const onName = (next: string) => {
    setName(next);
    globalThis.localStorage?.setItem('gg-handle', next);
  };

  // Auto-join a room when the page is opened via a shared direct link.
  const { playerId, view, room } = {
    playerId: client.state.playerId,
    view: client.state.view,
    room: client.state.room,
  };
  useEffect(() => {
    if (autoJoined.current || playerId === null) {
      return;
    }
    const pending = roomIdFromPath(window.location.pathname);
    if (pending) {
      autoJoined.current = true;
      client.joinRoom(parseRoomRef(pending), name || undefined);
    }
  }, [playerId, client, name]);

  // Keep the browser URL in sync so the address bar is always shareable.
  useEffect(() => {
    const target = view === 'room' && room ? `/room/${room.id}` : '/';
    if (window.location.pathname !== target) {
      window.history.replaceState(null, '', target);
    }
  }, [view, room]);

  return (
    <div className="app">
      <div className="dust" />
      <div className="dust two" />
      <h1 className="title">Gallows Gulch</h1>
      <p className="subtitle">A two-outlaw hangman standoff · Nederlands &amp; English</p>

      {client.state.error && (
        <ErrorBanner error={client.state.error} onDismiss={client.clearError} />
      )}

      {view === 'room' ? (
        <Room client={client} playerId={playerId} />
      ) : (
        <Lobby client={client} name={name} onName={onName} />
      )}
    </div>
  );
}
