import { useState } from 'react';
import type { Language, PublicRoomSummary, Visibility } from '@hangman/shared';
import { languageFlag, languageLabel } from '../labels.js';
import { CreateRoomPanel } from './CreateRoomPanel.js';

interface LobbyProps {
  rooms: PublicRoomSummary[];
  onCreate: (visibility: Visibility, language: Language) => void;
  onJoinRandom: () => void;
  onJoinRoom: (roomId: string) => void;
}

function extractRoomId(input: string): string {
  const trimmed = input.trim();
  const match = /\/room\/([^/?#]+)/i.exec(trimmed);
  return (match ? match[1] : trimmed).toUpperCase();
}

export function Lobby({ rooms, onCreate, onJoinRandom, onJoinRoom }: LobbyProps) {
  const [creating, setCreating] = useState(false);
  const [linkInput, setLinkInput] = useState('');

  if (creating) {
    return (
      <CreateRoomPanel
        onCreate={(visibility, language) => {
          setCreating(false);
          onCreate(visibility, language);
        }}
        onCancel={() => setCreating(false)}
      />
    );
  }

  return (
    <>
      <div className="panel panel--poster">
        <h2 className="panel__heading">The Saloon</h2>
        <div className="btn-row">
          <button type="button" className="btn btn--primary" onClick={() => setCreating(true)}>
            Create Room
          </button>
          <button type="button" className="btn btn--gold" onClick={onJoinRandom}>
            Join Random Room
          </button>
        </div>

        <form
          className="link-share"
          style={{ marginTop: '1rem' }}
          onSubmit={(event) => {
            event.preventDefault();
            if (linkInput.trim()) onJoinRoom(extractRoomId(linkInput));
          }}
        >
          <input
            className="choice"
            style={{ minWidth: '12rem' }}
            placeholder="Room code or link"
            value={linkInput}
            onChange={(event) => setLinkInput(event.target.value)}
            aria-label="Room code or link"
          />
          <button type="submit" className="btn">
            Join by Link
          </button>
        </form>
      </div>

      <div className="panel">
        <h2 className="panel__heading">Open Tables</h2>
        {rooms.length === 0 ? (
          <p className="empty-note">No open tables right now. Be the first to deal a hand!</p>
        ) : (
          <div className="room-grid">
            {rooms.map((room) => (
              <div key={room.id} className="room-card">
                <span className="room-card__code">{room.id}</span>
                <div className="room-card__meta">
                  <span className="badge badge--lang">
                    {languageFlag(room.language)} {languageLabel(room.language)}
                  </span>
                  <span className="badge">
                    {room.playerCount}/{room.maxPlayers}
                  </span>
                </div>
                <button type="button" className="btn btn--primary" onClick={() => onJoinRoom(room.id)}>
                  Sit Down
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
