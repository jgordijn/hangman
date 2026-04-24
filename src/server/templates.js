import { MAX_WRONG_GUESSES, maskWord } from '../shared/models.js';

const NOTICE_MESSAGES = Object.freeze({
  room_created: 'Notice: Your table is ready.',
  out_of_turn: 'Notice: It is the other cowpoke\'s turn.',
  duplicate_guess: 'Notice: That letter has already been called.',
  no_public_rooms: 'Notice: No public tables are waiting right now.',
  invalid_room_link: 'Notice: That room link does not point to a joinable table.',
  table_left: 'Notice: You left the table and returned to the saloon.',
  round_won: 'Notice: Round won.',
  round_lost: 'Notice: Round lost.',
  room_unavailable: 'Notice: This room is unavailable for joining.',
  rematch_unavailable: 'Notice: That rematch is not ready yet.',
  invalid_guess: 'Notice: Guess a single letter.',
  round_not_active: 'Notice: The round is not active right now.',
});

const ROOM_UNAVAILABLE_MESSAGES = Object.freeze({
  room_not_found: 'Room unavailable: that table does not exist anymore.',
  room_unavailable: 'Room unavailable: that table is already full or no longer joinable.',
});

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function titleCase(value) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function renderLayout({ title, body, liveReloadEndpoint = '' }) {
  const liveReloadAttribute = liveReloadEndpoint
    ? ` data-live-reload="${escapeHtml(liveReloadEndpoint)}"`
    : '';

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${escapeHtml(title)}</title>
    <link rel="stylesheet" href="/assets/styles.css">
    <script type="module" src="/assets/live-reload.js"></script>
  </head>
  <body${liveReloadAttribute}>
    ${body}
  </body>
</html>`;
}

function renderNotice(code) {
  const message = NOTICE_MESSAGES[code];
  return message
    ? `<aside class="notice-panel" role="status"><strong>Notice</strong><p>${escapeHtml(message)}</p></aside>`
    : '';
}

function renderRoomCards(rooms) {
  if (rooms.length === 0) {
    return '<p class="empty-state">No public tables are waiting just now. Start one and ring the bell.</p>';
  }

  return rooms
    .map(
      (room) => `
        <article class="room-card">
          <div>
            <h3>Table ${escapeHtml(room.id)}</h3>
            <p>${escapeHtml(titleCase(room.language))} · ${escapeHtml(room.occupancy)}</p>
          </div>
          <a class="button button--ghost" href="/room/${escapeHtml(room.id)}">Take Seat</a>
        </article>`,
    )
    .join('');
}

function renderPlayers(room) {
  return room.players
    .map((player) => `<li>${escapeHtml(player.label)}</li>`)
    .join('');
}

function renderGuessSummary(round) {
  const guessed = round.guessedLetters.map((letter) => letter.toUpperCase()).join(', ');
  const wrong = round.wrongLetters.map((letter) => letter.toUpperCase()).join(', ');
  return `
    <div class="guess-summary">
      <p>Guessed letters: ${guessed || 'None yet'}</p>
      <p>Wrong guesses: ${wrong || 'None yet'}</p>
      <p>Wrong attempts: ${round.wrongLetters.length}/${MAX_WRONG_GUESSES}</p>
    </div>`;
}

function renderScene(room) {
  const wrongCount = room.round?.wrongLetters.length ?? 0;
  const resultClass = {
    won: ' scene--victory',
    lost: ' scene--defeat',
  }[room.round?.result] ?? '';
  const guessClass = {
    wrong: ' scene--wrong',
    correct: ' scene--correct',
    won: ' scene--correct',
  }[room.round?.lastGuess?.outcome] ?? '';
  return `
    <section class="scene${resultClass}${guessClass}" aria-label="western comic hangman scene">
      <div class="ambient-dust ambient-dust--left"></div>
      <div class="ambient-dust ambient-dust--right"></div>
      <div class="gallows gallows--post"></div>
      <div class="gallows gallows--beam"></div>
      <div class="gallows gallows--rope"></div>
      <div class="outlaw outlaw--${wrongCount}">
        <div class="outlaw__hat"></div>
        <div class="outlaw__head"></div>
        <div class="outlaw__body"></div>
        <div class="outlaw__arm outlaw__arm--left"></div>
        <div class="outlaw__arm outlaw__arm--right"></div>
        <div class="outlaw__leg outlaw__leg--left"></div>
        <div class="outlaw__leg outlaw__leg--right"></div>
      </div>
    </section>`;
}

function renderRoundState(room, currentPlayerId, noticeCode) {
  if (room.status === 'waiting') {
    return `
      <section class="panel panel--wide">
        <h2>Waiting for a second cowpoke</h2>
        <p>Share this room link to invite a partner to the table.</p>
        <p class="share-link">${escapeHtml(room.shareUrl)}</p>
      </section>`;
  }

  const puzzle = maskWord(room.round.word, room.round.guessedLetters)
    .join(' ')
    .toUpperCase();
  const turnMessage = room.round.activePlayerId === currentPlayerId ? 'Your turn' : `Waiting on ${escapeHtml(room.players.find((player) => player.id === room.round.activePlayerId)?.label ?? 'the other cowpoke')}`;
  const resultHeading = room.round.result === 'won' ? 'Round won' : 'Round lost';
  const resultAccent = room.round.result === 'won' ? 'Victory' : `The word was ${room.round.word.toUpperCase()}`;
  const guessForm = room.status === 'playing'
    ? `
        <form class="guess-form" method="post" action="/room/${escapeHtml(room.id)}/guess">
          <input type="hidden" name="playerId" value="${escapeHtml(currentPlayerId)}">
          <label>
            Guess a letter
            <input name="letter" maxlength="1" autocomplete="off">
          </label>
          <button class="button" type="submit">Fire Guess</button>
        </form>`
    : `
        <form method="post" action="/room/${escapeHtml(room.id)}/rematch">
          <input type="hidden" name="playerId" value="${escapeHtml(currentPlayerId)}">
          <button class="button" type="submit">Play Again</button>
        </form>`;

  return `
    <section class="panel panel--wide">
      <h2>${room.status === 'playing' ? turnMessage : resultHeading}</h2>
      <p class="puzzle">${escapeHtml(puzzle)}</p>
      ${renderGuessSummary(room.round)}
      ${room.status === 'finished' ? `<p class="result-banner">${escapeHtml(resultAccent)}</p>` : ''}
      ${guessForm}
      ${renderNotice(noticeCode)}
    </section>`;
}

export function renderLobbyPage({ rooms, noticeCode }) {
  return renderLayout({
    title: 'The Hanging Saloon',
    liveReloadEndpoint: '/events/lobby',
    body: `
      <main class="shell">
        <header class="hero">
          <p class="eyebrow">Western comic multiplayer hangman</p>
          <h1>The Hanging Saloon</h1>
          <p>Gather a partner, claim a table, and keep the outlaw swinging.</p>
        </header>
        ${renderNotice(noticeCode)}
        <section class="grid">
          <form class="panel" method="post" action="/rooms">
            <h2>Create Room</h2>
            <label>Visibility
              <select name="visibility">
                <option value="public">Public</option>
                <option value="private">Private</option>
              </select>
            </label>
            <label>Language
              <select name="language">
                <option value="english">English</option>
                <option value="dutch">Dutch</option>
              </select>
            </label>
            <button class="button" type="submit">Create Room</button>
          </form>
          <form class="panel" method="post" action="/join-random">
            <h2>Join Random Room</h2>
            <p>Hop into any public waiting table with one free stool.</p>
            <button class="button button--accent" type="submit">Join Random Room</button>
          </form>
          <form class="panel" method="post" action="/join-by-link">
            <h2>Join Room by Link</h2>
            <label>Room link or code
              <input name="roomLink" placeholder="https://example.com/room/abc123 or abc123">
            </label>
            <button class="button button--ghost" type="submit">Join Room by Link</button>
          </form>
        </section>
        <section class="panel panel--wide">
          <h2>Open Tables</h2>
          <div class="room-list">
            ${renderRoomCards(rooms)}
          </div>
        </section>
      </main>`,
  });
}

export function renderRoomPage({ room, currentPlayerId, noticeCode }) {
  const liveReloadEndpoint = `/room/${room.id}/events?player=${encodeURIComponent(currentPlayerId)}`;
  return renderLayout({
    title: `Room ${room.id}`,
    liveReloadEndpoint,
    body: `
      <main class="shell shell--room">
        <header class="hero hero--compact">
          <a class="back-link" href="/">Back to the Saloon</a>
          <h1>Room ${escapeHtml(room.id)}</h1>
          <p>${escapeHtml(titleCase(room.language))} · ${escapeHtml(titleCase(room.visibility))}</p>
        </header>
        <section class="grid grid--room">
          <aside class="panel">
            <h2>Table Details</h2>
            <p>Language: ${escapeHtml(titleCase(room.language))}</p>
            <p>Players:</p>
            <ul>${renderPlayers(room)}</ul>
            <form method="post" action="/room/${escapeHtml(room.id)}/leave">
              <input type="hidden" name="playerId" value="${escapeHtml(currentPlayerId)}">
              <button class="button button--ghost" type="submit">Leave Table</button>
            </form>
          </aside>
          ${renderScene(room)}
          ${renderRoundState(room, currentPlayerId, noticeCode)}
        </section>
      </main>`,
  });
}

export function renderUnavailablePage({ reasonCode }) {
  const message = ROOM_UNAVAILABLE_MESSAGES[reasonCode] ?? ROOM_UNAVAILABLE_MESSAGES.room_unavailable;
  return renderLayout({
    title: 'Room unavailable',
    body: `
      <main class="shell shell--narrow">
        <section class="panel panel--wide">
          <h1>Room unavailable</h1>
          <p>${escapeHtml(message)}</p>
          <a class="button" href="/">Back to the Saloon</a>
        </section>
      </main>`,
  });
}
