import type { GameView, RoomView } from '../shared/models.js';
import type { GameClient } from './useGameClient.js';
import { HangmanScene } from './HangmanScene.js';
import { LANGUAGE_LABELS, LanguageBadge } from './components.js';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

function PlayerChips({ room, playerId }: { room: RoomView; playerId: string | null }) {
  return (
    <div className="players">
      {room.players.map((p) => (
        <span
          key={p.id}
          className={`player-chip${room.activePlayerId === p.id ? ' active' : ''}`}
        >
          {p.name}
          {p.id === playerId ? ' (you)' : ''}
        </span>
      ))}
    </div>
  );
}

function ShareLink({ roomUrl }: { roomUrl: string }) {
  return (
    <div className="share">
      <span>Share this link with your partner:</span>
      <code>{roomUrl}</code>
      <button
        className="btn btn-ghost"
        onClick={() => navigator.clipboard?.writeText(roomUrl)}
      >
        Copy
      </button>
    </div>
  );
}

function WaitingRoom({
  room,
  roomUrl,
  client,
  playerId,
}: {
  room: RoomView;
  roomUrl: string | null;
  client: GameClient;
  playerId: string | null;
}) {
  return (
    <div className="panel">
      <div className="row spread">
        <h2>Table {room.id}</h2>
        <LanguageBadge language={room.language} />
      </div>
      <PlayerChips room={room} playerId={playerId} />
      <p className="status">
        🌵 Waiting for a second gunslinger to mosey on in…
      </p>
      {roomUrl && <ShareLink roomUrl={roomUrl} />}
      <button className="btn btn-ghost" style={{ marginTop: 16 }} onClick={() => client.leave()}>
        ← Leave table
      </button>
    </div>
  );
}

function Puzzle({ game }: { game: GameView }) {
  return (
    <div className="puzzle">
      {game.maskedWord.map((char, i) =>
        char === ' ' ? (
          <span key={i} className="slot space" />
        ) : (
          <span key={i} className={`slot${char ? ' revealed' : ''}`}>{char ?? ''}</span>
        ),
      )}
    </div>
  );
}

function Keyboard({
  game,
  disabled,
  onGuess,
}: {
  game: GameView;
  disabled: boolean;
  onGuess: (letter: string) => void;
}) {
  return (
    <div className="keyboard">
      {ALPHABET.map((letter) => {
        const correct = game.guessedLetters.includes(letter);
        const wrong = game.wrongLetters.includes(letter);
        return (
          <button
            key={letter}
            className={`key${correct ? ' correct' : ''}${wrong ? ' wrong' : ''}`}
            disabled={disabled || correct || wrong}
            onClick={() => onGuess(letter)}
          >
            {letter}
          </button>
        );
      })}
    </div>
  );
}

function GameScreen({
  room,
  game,
  client,
  playerId,
}: {
  room: RoomView;
  game: GameView;
  client: GameClient;
  playerId: string | null;
}) {
  const finished = game.status !== 'playing';
  const yourTurn = room.activePlayerId === playerId;
  const otherName =
    room.players.find((p) => p.id !== playerId)?.name ?? 'your partner';

  return (
    <div className="panel">
      <div className="row spread">
        <h2>Table {room.id}</h2>
        <span>
          <LanguageBadge language={room.language} /> {LANGUAGE_LABELS[room.language]}
        </span>
      </div>
      <PlayerChips room={room} playerId={playerId} />

      <HangmanScene wrongCount={game.wrongCount} status={game.status} />
      <p className="status">Misses: {game.wrongCount} / {game.maxWrong}</p>

      <Puzzle game={game} />

      {finished ? (
        <>
          <p className={`result ${game.status}`}>
            {game.status === 'won' ? '🎉 Yeehaw — you cracked it!' : '💀 He swung. Tough luck.'}
          </p>
          <div className="row" style={{ justifyContent: 'center' }}>
            <button className="btn btn-primary" onClick={() => client.rematch()}>
              🔁 Deal again
            </button>
            <button className="btn btn-ghost" onClick={() => client.leave()}>
              ← Leave table
            </button>
          </div>
        </>
      ) : (
        <>
          <p className={`status ${yourTurn ? 'turn-you' : 'turn-other'}`}>
            {yourTurn ? '🔫 Your shot, partner!' : `⏳ Waiting for ${otherName}…`}
          </p>
          <Keyboard game={game} disabled={!yourTurn} onGuess={(l) => client.guess(l)} />
          <button className="btn btn-ghost" style={{ marginTop: 16 }} onClick={() => client.leave()}>
            ← Leave table
          </button>
        </>
      )}
    </div>
  );
}

/** Routes between the waiting room and the active game based on room status. */
export function Room({
  client,
  playerId,
}: {
  client: GameClient;
  playerId: string | null;
}) {
  const room = client.state.room;
  if (!room) {
    return null;
  }
  if (room.status === 'waiting' || room.game === null) {
    return (
      <WaitingRoom
        room={room}
        roomUrl={client.state.roomUrl}
        client={client}
        playerId={playerId}
      />
    );
  }
  return <GameScreen room={room} game={room.game} client={client} playerId={playerId} />;
}
