import { Socket } from 'socket.io-client';
import {
  ServerToClientEvents,
  ClientToServerEvents,
  Room,
} from '../../../shared/models';

type TypedSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

export function renderFinishedRoom(
  container: HTMLElement,
  room: Room,
  socket: TypedSocket
) {
  const round = room.round;
  if (!round) return;

  const isWin = round.result === 'win';
  const revealedWord = round.word;

  container.innerHTML = `
    <div class="finished-room ${isWin ? 'finished-win' : 'finished-loss'}">
      <header class="finished-header">
        <h1>${isWin ? '🎉 Yeehaw!' : '💀 Oh no...'}</h1>
        <p class="finished-subtitle">
          ${isWin ? 'You cracked the word together!' : 'The outlaw met his fate...'}
        </p>
      </header>

      <div class="finished-content">
        <div class="finished-word">
          <span class="word-reveal">${revealedWord.split('').join(' ')}</span>
        </div>

        <div class="finished-stats">
          <div class="stat">
            <span class="stat-label">Misses</span>
            <span class="stat-value">${round.wrongGuesses.length}</span>
          </div>
          <div class="stat">
            <span class="stat-label">Guesses</span>
            <span class="stat-value">${round.guessedLetters.length}</span>
          </div>
        </div>

        <div class="finished-actions">
          <button class="btn btn-primary btn-large" id="rematch-btn">
            🔄 Rematch
          </button>
          <button class="btn btn-ghost btn-leave" id="leave-btn">
            🚪 Back to Saloon
          </button>
        </div>
      </div>
    </div>
  `;

  document.getElementById('rematch-btn')?.addEventListener('click', () => {
    socket.emit('round:rematch');
  });

  document.getElementById('leave-btn')?.addEventListener('click', () => {
    socket.emit('room:leave');
  });
}
