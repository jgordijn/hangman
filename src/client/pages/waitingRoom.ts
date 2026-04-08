import { Socket } from 'socket.io-client';
import {
  ServerToClientEvents,
  ClientToServerEvents,
  Room,
} from '../../../shared/models';

type TypedSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

export function renderWaitingRoom(
  container: HTMLElement,
  room: Room,
  socket: TypedSocket
) {
  const roomLink = `${window.location.origin}${window.location.pathname}#/room/${room.id}`;

  container.innerHTML = `
    <div class="waiting-room">
      <header class="room-header">
        <h1>🤠 Waiting for Partner...</h1>
        <div class="room-meta">
          <span class="badge">${room.language === 'dutch' ? '🇳🇱 Dutch' : '🇬🇧 English'}</span>
          <span class="badge">${room.visibility === 'public' ? '🌍 Public' : '🔒 Private'}</span>
        </div>
      </header>

      <div class="waiting-content">
        <div class="waiting-illustration">
          <div class="swing-animation">
            🪢
          </div>
          <p class="waiting-text">Sit tight, partner. Another player will join soon...</p>
        </div>

        <div class="room-link-section">
          <h3>Share this link to invite a player:</h3>
          <div class="link-box">
            <input type="text" value="${roomLink}" readonly class="input-field link-input" id="room-link" />
            <button class="btn btn-secondary" id="copy-link-btn">📋 Copy</button>
          </div>
        </div>

        <button class="btn btn-ghost btn-leave" id="leave-btn">
          🚪 Leave Table
        </button>
      </div>
    </div>
  `;

  document.getElementById('copy-link-btn')?.addEventListener('click', () => {
    const input = document.getElementById('room-link') as HTMLInputElement;
    if (input) {
      navigator.clipboard.writeText(input.value).then(() => {
        const btn = document.getElementById('copy-link-btn');
        if (btn) btn.textContent = '✅ Copied!';
      });
    }
  });

  document.getElementById('leave-btn')?.addEventListener('click', () => {
    socket.emit('room:leave');
  });
}
