import { useState } from 'react';
import { LANGUAGES, VISIBILITIES, type Language, type Visibility } from '../shared/models.js';
import type { GameClient } from './useGameClient.js';
import { LANGUAGE_LABELS, LanguageBadge, parseRoomRef } from './components.js';

/**
 * The saloon: the main lobby. Players set a name, browse joinable public rooms,
 * create their own room (choosing visibility + language), join by a shared
 * link, or drop into a random public table. (Tasks 4.1, 4.2.)
 */
export function Lobby({ client, name, onName }: {
  client: GameClient;
  name: string;
  onName: (name: string) => void;
}) {
  const [creating, setCreating] = useState(false);
  const [visibility, setVisibility] = useState<Visibility>('public');
  const [language, setLanguage] = useState<Language>('en');
  const [linkInput, setLinkInput] = useState('');

  const rooms = client.state.rooms;

  return (
    <>
      <div className="panel">
        <h2>🤠 Howdy, partner</h2>
        <label>
          Your handle
          <input
            value={name}
            maxLength={20}
            placeholder="Sundance"
            onChange={(e) => onName(e.target.value)}
          />
        </label>
        <div className="row" style={{ marginTop: 16 }}>
          <button className="btn btn-primary" onClick={() => setCreating((c) => !c)}>
            {creating ? 'Cancel' : '＋ Create Room'}
          </button>
          <button
            className="btn"
            onClick={() => client.joinRandom(name || undefined)}
          >
            🎲 Join Random Room
          </button>
          <button className="btn btn-ghost" onClick={() => client.refreshLobby()}>
            ↻ Refresh
          </button>
        </div>

        {creating && (
          <div className="panel" style={{ marginTop: 16 }}>
            <h2>Set up the table</h2>
            <div className="row">
              <label>
                Visibility
                <select
                  value={visibility}
                  onChange={(e) => setVisibility(e.target.value as Visibility)}
                >
                  {VISIBILITIES.map((v) => (
                    <option key={v} value={v}>
                      {v === 'public' ? 'Public (listed)' : 'Private (link only)'}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Language
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as Language)}
                >
                  {LANGUAGES.map((l) => (
                    <option key={l} value={l}>
                      {LANGUAGE_LABELS[l]}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <button
              className="btn btn-primary"
              style={{ marginTop: 14 }}
              onClick={() =>
                client.createRoom({ visibility, language, name: name || undefined })
              }
            >
              Open the saloon doors
            </button>
          </div>
        )}
      </div>

      <div className="panel">
        <h2>Join by link</h2>
        <div className="row">
          <input
            style={{ flex: 1, minWidth: 200 }}
            value={linkInput}
            placeholder="Paste a room link or code"
            onChange={(e) => setLinkInput(e.target.value)}
          />
          <button
            className="btn"
            disabled={parseRoomRef(linkInput) === ''}
            onClick={() => client.joinRoom(parseRoomRef(linkInput), name || undefined)}
          >
            Ride in
          </button>
        </div>
      </div>

      <div className="panel">
        <h2>🐎 Tables waiting for a partner</h2>
        {rooms.length === 0 ? (
          <p className="empty-note">
            No public tables right now. Be the first to deal a hand!
          </p>
        ) : (
          <div className="room-list">
            {rooms.map((room) => (
              <div className="room-card" key={room.id}>
                <span className="room-id">{room.id}</span>
                <div className="row spread">
                  <LanguageBadge language={room.language} />
                  <span>{room.playerCount}/2 seated</span>
                </div>
                <button
                  className="btn btn-primary"
                  onClick={() => client.joinRoom(room.id, name || undefined)}
                >
                  Sit down
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
