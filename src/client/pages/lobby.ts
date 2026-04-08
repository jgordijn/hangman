import { Socket } from 'socket.io-client';
import {
  ServerToClientEvents,
  ClientToServerEvents,
  LobbyRoom,
} from '../../../shared/models';

type TypedSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

export function renderLobby(
  container: HTMLElement,
  rooms: LobbyRoom[],
  socket: TypedSocket,
  onCreateRoom: () => void
) {
  container.innerHTML = `
    <div class="lobby">
      <header class="lobby-header">
        <h1>🤠 Hangman Saloon</h1>
        <p class="lobby-subtitle">Step right up, partner!</p>
      </header>

      <div class="lobby-actions">
        <button class="btn btn-primary btn-large" id="create-room-btn">
          🏗️ Create Room
        </button>
        <button class="btn btn-secondary btn-large" id="join-random-btn">
          🎲 Join Random
        </button>
      </div>

      <div class="lobby-rooms">
        <h2>Public Tables</h2>
        ${
          rooms.length === 0
            ? '<p class="lobby-empty">No public rooms waiting. Create one or try a private link!</p>'
            : `<div class="room-cards">
                ${rooms
                  .map(
                    (r) => `
                  <div class="room-card" data-room-id="${r.id}">
                    <div class="room-card-badge room-card-lang">${r.language === 'dutch' ? '🇳🇱 Dutch' : '🇬🇧 English'}</div>
                    <div class="room-card-players">${r.playerCount}/${r.maxPlayers} players</div>
                    <button class="btn btn-join" data-room-id="${r.id}">Join Table</button>
                  </div>
                `
                  )
                  .join('')}
              </div>`
        }
      </div>

      <div class="lobby-join-link">
        <h3>Join by Room Link</h3>
        <div class="join-link-form">
          <input type="text" id="room-link-input" placeholder="Enter room code or link" class="input-field" />
          <button class="btn btn-secondary" id="join-link-btn">🔗 Join</button>
        </div>
      </div>
    </div>
  `;

  // Event listeners
  document.getElementById('create-room-btn')?.addEventListener('click', () => {
    onCreateRoom();
  });

  document.getElementById('join-random-btn')?.addEventListener('click', () => {
    socket.emit('room:joinRandom');
  });

  document.querySelectorAll('.btn-join').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      const target = e.currentTarget as HTMLElement;
      const roomId = target.dataset.roomId;
      if (roomId) socket.emit('room:join', roomId);
    });
  });

  document.getElementById('join-link-btn')?.addEventListener('click', () => {
    const input = document.getElementById('room-link-input') as HTMLInputElement;
    const value = input?.value.trim();
    if (!value) return;

    // Extract room code from link or use directly
    const match = value.match(/room\/([A-Z0-9]+)/i);
    const roomId = match ? match[1] : value;
    socket.emit('room:join', roomId.toUpperCase());
  });
}
