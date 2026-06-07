import { useState } from 'react';
import type { RoomView } from '@hangman/shared';
import { languageFlag, languageLabel } from '../labels.js';

interface WaitingRoomProps {
  room: RoomView;
  onLeave: () => void;
}

export function WaitingRoom({ room, onLeave }: WaitingRoomProps) {
  const [copied, setCopied] = useState(false);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(room.url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="panel panel--poster">
      <h2 className="panel__heading">Table {room.id}</h2>
      <div className="btn-row" style={{ marginBottom: '0.8rem' }}>
        <span className="badge badge--lang">
          {languageFlag(room.language)} {languageLabel(room.language)}
        </span>
        <span className="badge">{room.visibility === 'private' ? 'Private' : 'Public'}</span>
      </div>

      <p className="status-line">
        Waitin' on a second gunslinger to mosey in&hellip;
      </p>

      <p className="field-label">Share this table</p>
      <div className="link-share">
        <code>{room.url}</code>
        <button type="button" className="btn btn--gold" onClick={copyLink}>
          {copied ? 'Copied!' : 'Copy Link'}
        </button>
      </div>

      <div className="btn-row" style={{ marginTop: '1.2rem' }}>
        <button type="button" className="btn btn--ghost" onClick={onLeave}>
          Leave Table
        </button>
      </div>
    </div>
  );
}
