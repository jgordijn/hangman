import assert from 'node:assert/strict';
import test from 'node:test';

import { createPlayerModel, createRoomModel, createRoundModel } from '../src/shared/models.js';
import {
  renderLobbyPage,
  renderRoomPage,
  renderUnavailablePage,
} from '../src/server/templates.js';

function createPlayingRoom() {
  const host = createPlayerModel({ id: 'player-1', seat: 1 });
  const guest = createPlayerModel({ id: 'player-2', seat: 2 });
  const round = createRoundModel({ word: 'saloon', activePlayerId: host.id });
  round.guessedLetters.push('s', 'o');
  round.wrongLetters.push('z');
  round.lastGuess = { letter: 'o', outcome: 'correct', playerId: host.id };

  return createRoomModel({
    id: 'room-1',
    visibility: 'public',
    language: 'english',
    players: [host, guest],
    round,
    shareUrl: 'https://example.com/room/room-1',
    status: 'playing',
  });
}

test('renderLobbyPage shows create, join, and room discovery actions in the saloon theme', () => {
  const html = renderLobbyPage({
    noticeCode: 'room_created',
    rooms: [
      {
        id: 'room-1',
        language: 'english',
        occupancy: '1/2',
        shareUrl: 'https://example.com/room/room-1',
        visibility: 'public',
        status: 'waiting',
      },
    ],
  });

  assert.match(html, /The Hanging Saloon/);
  assert.match(html, /Create Room/);
  assert.match(html, /Join Random Room/);
  assert.match(html, /Join Room by Link/);
  assert.match(html, /English/);
  assert.match(html, /room-card/);
  assert.match(html, /Notice/);
});

test('renderRoomPage shows waiting-room details and a share link before gameplay begins', () => {
  const host = createPlayerModel({ id: 'player-1', seat: 1 });
  const room = createRoomModel({
    id: 'room-1',
    visibility: 'private',
    language: 'dutch',
    players: [host],
    round: null,
    shareUrl: 'https://example.com/room/room-1',
    status: 'waiting',
  });

  const html = renderRoomPage({ room, currentPlayerId: host.id });

  assert.match(html, /Waiting for a second cowpoke/);
  assert.match(html, /https:\/\/example.com\/room\/room-1/);
  assert.match(html, /Dutch/);
  assert.match(html, /Leave Table/);
});

test('renderRoomPage shows the active puzzle, scene, and turn-based guess form during gameplay', () => {
  const room = createPlayingRoom();
  const html = renderRoomPage({ room, currentPlayerId: 'player-1' });

  assert.match(html, /Your turn/);
  assert.match(html, /S _ _ O O _/);
  assert.match(html, /Wrong guesses: Z/);
  assert.match(html, /Guess a letter/);
  assert.match(html, /outlaw/);
  assert.match(html, /ambient-dust/);
});

test('renderRoomPage shows empty guess summaries before any guesses have been made', () => {
  const host = createPlayerModel({ id: 'player-1', seat: 1 });
  const guest = createPlayerModel({ id: 'player-2', seat: 2 });
  const room = createRoomModel({
    id: 'room-2',
    visibility: 'public',
    language: 'english',
    players: [host, guest],
    round: createRoundModel({ word: 'cactus', activePlayerId: host.id }),
    shareUrl: 'https://example.com/room/room-2',
    status: 'playing',
  });

  const html = renderRoomPage({ room, currentPlayerId: host.id });

  assert.match(html, /Guessed letters: None yet/);
  assert.match(html, /Wrong guesses: None yet/);
});

test('renderRoomPage shows end-of-round feedback and rematch controls', () => {
  const room = createPlayingRoom();
  room.status = 'finished';
  room.round.result = 'won';
  room.round.activePlayerId = null;
  room.round.lastGuess = { letter: 'n', outcome: 'won', playerId: 'player-2' };

  const html = renderRoomPage({ room, currentPlayerId: 'player-2', noticeCode: 'round_won' });

  assert.match(html, /Round won/);
  assert.match(html, /Play Again/);
  assert.match(html, /Victory/);
});

test('renderUnavailablePage explains when a room cannot be joined', () => {
  const html = renderUnavailablePage({ reasonCode: 'room_unavailable' });

  assert.match(html, /Room unavailable/);
  assert.match(html, /Back to the Saloon/);
});

test('renderLobbyPage shows an empty-state message when no public rooms are available', () => {
  const html = renderLobbyPage({ rooms: [], noticeCode: null });

  assert.match(html, /No public tables are waiting just now/);
  assert.doesNotMatch(html, /notice-panel/);
});

test('renderRoomPage shows defeat feedback when the room loses and waits on the other player when active', () => {
  const room = createPlayingRoom();
  const activeHtml = renderRoomPage({ room, currentPlayerId: 'player-2' });
  assert.match(activeHtml, /Waiting on Cowpoke 1/);

  room.status = 'finished';
  room.round.result = 'lost';
  room.round.lastGuess = { letter: 'z', outcome: 'wrong', playerId: 'player-2' };
  room.round.activePlayerId = null;

  const lostHtml = renderRoomPage({ room, currentPlayerId: 'player-2' });
  assert.match(lostHtml, /Round lost/);
  assert.match(lostHtml, /The word was SALOON/);
  assert.match(lostHtml, /scene--defeat/);
  assert.match(lostHtml, /scene--wrong/);
});

test('renderRoomPage falls back to a generic waiting label when the active player is unknown', () => {
  const room = createPlayingRoom();
  room.round.activePlayerId = 'missing-player';

  const html = renderRoomPage({ room, currentPlayerId: 'player-2' });
  assert.match(html, /Waiting on the other cowpoke/);
});

test('renderUnavailablePage falls back to the generic unavailable message for unknown reasons', () => {
  const html = renderUnavailablePage({ reasonCode: 'mystery' });

  assert.match(html, /already full or no longer joinable/);
});
