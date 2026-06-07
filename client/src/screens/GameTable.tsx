import { useEffect, useRef, useState } from 'react';
import type { RoomView } from '@hangman/shared';
import { HangmanScene } from '../components/HangmanScene.js';
import { WordDisplay } from '../components/WordDisplay.js';
import { Keyboard } from '../components/Keyboard.js';
import { languageFlag, languageLabel } from '../labels.js';

interface GameTableProps {
  room: RoomView;
  onGuess: (letter: string) => void;
  onRematch: () => void;
  onLeave: () => void;
}

export function GameTable({ room, onGuess, onRematch, onLeave }: GameTableProps) {
  const game = room.game;
  const [shake, setShake] = useState(false);
  const prevWrong = useRef(game?.wrongCount ?? 0);

  useEffect(() => {
    if (!game) return;
    if (game.wrongCount > prevWrong.current) {
      setShake(true);
      const timer = window.setTimeout(() => setShake(false), 420);
      prevWrong.current = game.wrongCount;
      return () => window.clearTimeout(timer);
    }
    prevWrong.current = game.wrongCount;
  }, [game?.wrongCount]);

  if (!game) return null;

  const me = room.players.find((p) => p.id === room.you);
  const opponent = room.players.find((p) => p.id !== room.you);
  const finished = game.status === 'finished';
  const yourTurn = game.activePlayerId === room.you;
  const activeName =
    game.activePlayerId === room.you
      ? me?.name
      : room.players.find((p) => p.id === game.activePlayerId)?.name;

  return (
    <div className="panel panel--poster">
      <div className="btn-row" style={{ marginBottom: '0.6rem' }}>
        <span className="badge badge--lang">
          {languageFlag(room.language)} {languageLabel(room.language)}
        </span>
        <span className="badge">Table {room.id}</span>
        <span className="badge">
          Misses {game.wrongCount}/{game.maxWrong}
        </span>
      </div>

      <div className={shake ? 'shake' : undefined}>
        <HangmanScene wrongCount={game.wrongCount} outcome={game.outcome} />
      </div>

      <WordDisplay masked={game.masked} revealedWord={game.revealedWord} />

      {finished ? (
        <div className={`result result--${game.outcome}`}>
          <p className="result__title">
            {game.outcome === 'won' ? 'Yee-haw! Word wrangled!' : 'Strung up!'}
          </p>
          <p className="result__word">
            The word was <strong>{game.revealedWord}</strong>
          </p>
          <div className="btn-row" style={{ marginTop: '0.8rem' }}>
            <button type="button" className="btn btn--primary" onClick={onRematch}>
              Play Again
            </button>
            <button type="button" className="btn btn--ghost" onClick={onLeave}>
              Leave Table
            </button>
          </div>
        </div>
      ) : (
        <>
          <p className="status-line">
            {yourTurn ? (
              <span className="turn-pill turn-pill--you">Your draw, {me?.name}!</span>
            ) : (
              <span className="turn-pill">Waitin&rsquo; on {activeName ?? opponent?.name}&hellip;</span>
            )}
          </p>
          <Keyboard
            guessedLetters={game.guessedLetters}
            wrongLetters={game.wrongLetters}
            disabled={!yourTurn}
            onGuess={onGuess}
          />
          <div className="btn-row" style={{ marginTop: '1rem' }}>
            <button type="button" className="btn btn--ghost" onClick={onLeave}>
              Leave Table
            </button>
          </div>
        </>
      )}
    </div>
  );
}
