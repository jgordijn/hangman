import { useGameConnection } from './net/useGameConnection.js';
import { Lobby } from './screens/Lobby.js';
import { WaitingRoom } from './screens/WaitingRoom.js';
import { GameTable } from './screens/GameTable.js';

export function App() {
  const game = useGameConnection();
  const { room } = game;

  return (
    <div className="app">
      {game.status !== 'open' && (
        <div className="conn-banner">
          {game.status === 'connecting' ? 'Saddlin&rsquo; up&hellip;' : 'Lost the wire — reconnecting&hellip;'}
        </div>
      )}

      <header>
        <h1 className="app__title">Gallows Gulch</h1>
        <p className="app__subtitle">A Two-Hand Hangman Showdown</p>
      </header>

      {!room && (
        <Lobby
          rooms={game.lobby}
          onCreate={game.createRoom}
          onJoinRandom={game.joinRandom}
          onJoinRoom={game.joinRoom}
        />
      )}

      {room && room.status === 'waiting' && (
        <WaitingRoom room={room} onLeave={game.leave} />
      )}

      {room && room.status !== 'waiting' && (
        <GameTable
          room={room}
          onGuess={game.guess}
          onRematch={game.rematch}
          onLeave={game.leave}
        />
      )}

      {game.error && (
        <div className="toast" role="alert" onClick={game.dismissError}>
          {game.error}
        </div>
      )}
    </div>
  );
}
