import { Socket } from 'socket.io-client';
import {
  ServerToClientEvents,
  ClientToServerEvents,
  Room,
  MAX_WRONG_GUESSES,
} from '../../../shared/models';

type TypedSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

export function renderGameRoom(
  container: HTMLElement,
  room: Room,
  socket: TypedSocket
) {
  const round = room.round;
  if (!round) return;

  const isMyTurn = round.activePlayerId === socket.id;
  const wordDisplay = renderWord(round.word, round.revealed);
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

  container.innerHTML = `
    <div class="game-room">
      <header class="game-header">
        <h1>🤠 Hangman</h1>
        <div class="game-meta">
          <span class="badge">${room.language === 'dutch' ? '🇳🇱 Dutch' : '🇬🇧 English'}</span>
          <span class="turn-indicator ${isMyTurn ? 'my-turn' : ''}">
            ${isMyTurn ? '🎯 Your turn!' : '⏳ Opponent\'s turn...'}
          </span>
        </div>
      </header>

      <div class="game-content">
        <div class="hangman-scene">
          ${renderHangmanScene(round.wrongGuesses.length)}
        </div>

        <div class="word-display">
          ${wordDisplay}
        </div>

        <div class="wrong-guesses">
          <span class="wrong-label">Misses: ${round.wrongGuesses.length}/${MAX_WRONG_GUESSES}</span>
          <span class="wrong-letters">${round.wrongGuesses.join(' ')}</span>
        </div>

        <div class="keyboard ${isMyTurn ? '' : 'keyboard-disabled'}">
          ${alphabet
            .split('')
            .map((letter) => {
              const guessed = round.guessedLetters.includes(letter);
              const isCorrect = guessed && round.word.toUpperCase().includes(letter);
              const isWrong = guessed && !round.word.toUpperCase().includes(letter);
              return `
                <button
                  class="key ${guessed ? (isCorrect ? 'key-correct' : 'key-wrong') : ''} ${!isMyTurn || guessed ? 'key-disabled' : ''}"
                  data-letter="${letter}"
                  ${!isMyTurn || guessed ? 'disabled' : ''}
                >
                  ${letter}
                </button>
              `;
            })
            .join('')}
        </div>
      </div>

      <button class="btn btn-ghost btn-leave" id="leave-btn">
        🚪 Leave Table
      </button>
    </div>
  `;

  // Add keyboard event listeners
  document.querySelectorAll('.key:not(.key-disabled)').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      const target = e.currentTarget as HTMLElement;
      const letter = target.dataset.letter;
      if (letter && isMyTurn) {
        socket.emit('guess:submit', letter);
      }
    });
  });

  // Physical keyboard support
  const handleKeyPress = (e: KeyboardEvent) => {
    const key = e.key.toUpperCase();
    if (/^[A-Z]$/.test(key) && isMyTurn && !round.guessedLetters.includes(key)) {
      socket.emit('guess:submit', key);
    }
  };
  document.addEventListener('keydown', handleKeyPress);

  document.getElementById('leave-btn')?.addEventListener('click', () => {
    document.removeEventListener('keydown', handleKeyPress);
    socket.emit('room:leave');
  });
}

function renderWord(word: string, revealed: number[]): string {
  return word
    .split('')
    .map((char, i) => {
      const isRevealed = revealed.includes(i);
      return `<span class="letter-slot ${isRevealed ? 'revealed' : ''}">${isRevealed ? char : '_'}</span>`;
    })
    .join('');
}

function renderHangmanScene(wrongCount: number): string {
  // Dalton-inspired outlaw hangman scene with progressive states
  const parts = [
    // 1: Gallows base
    `<div class="gallows-base"></div>`,
    // 2: Pole
    `<div class="gallows-pole"></div>`,
    // 3: Beam
    `<div class="gallows-beam"></div>`,
    // 4: Rope
    `<div class="gallows-rope"></div>`,
    // 5: Head (outlaw with hat)
    `<div class="outlaw-head">
      <div class="outlaw-hat"></div>
      <div class="outlaw-face"></div>
    </div>`,
    // 6: Body (striped prison outfit)
    `<div class="outlaw-body"></div>`,
    // 7: Legs
    `<div class="outlaw-legs"></div>`,
  ];

  // Show gallows always, reveal outlaw progressively
  const sceneParts = [];
  // Always show gallows structure
  sceneParts.push(parts[0]); // base
  if (wrongCount >= 1) sceneParts.push(parts[1]); // pole
  if (wrongCount >= 1) sceneParts.push(parts[2]); // beam
  if (wrongCount >= 1) sceneParts.push(parts[3]); // rope
  if (wrongCount >= 2) sceneParts.push(parts[4]); // head
  if (wrongCount >= 4) sceneParts.push(parts[5]); // body
  if (wrongCount >= 6) sceneParts.push(parts[6]); // legs

  return `<div class="scene-container" data-wrong="${wrongCount}">${sceneParts.join('')}</div>`;
}
