const appRoot = document.querySelector('#app');
const ROOM_CREDENTIAL_PREFIX = 'dusty-letters:room:';
const PLAYER_NAME_KEY = 'dusty-letters:player-name';

const state = {
  playerName: localStorage.getItem(PLAYER_NAME_KEY) || '',
  lobbyRooms: [],
  lobbyMessage: '',
  roomMessage: '',
  roomAccess: null,
  room: null,
  lobbySocket: null,
  roomSocket: null,
};

function getRoomIdFromPath() {
  const match = window.location.pathname.match(/^\/room\/([a-z0-9]+)$/i);
  return match ? match[1] : null;
}

function isRoomPage() {
  return Boolean(getRoomIdFromPath());
}

function getRoomStorageKey(roomId) {
  return `${ROOM_CREDENTIAL_PREFIX}${roomId}`;
}

function getSavedCredentials(roomId) {
  try {
    const raw = localStorage.getItem(getRoomStorageKey(roomId));
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveCredentials(roomId, player) {
  localStorage.setItem(getRoomStorageKey(roomId), JSON.stringify(player));
}

function clearCredentials(roomId) {
  localStorage.removeItem(getRoomStorageKey(roomId));
}


function savePlayerName(name) {
  state.playerName = name;
  localStorage.setItem(PLAYER_NAME_KEY, name);
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

async function api(path, options = {}) {
  const response = await fetch(path, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.error || 'Something went wrong.');
  }

  return data;
}

function formatLanguage(language) {
  return language === 'dutch' ? 'Dutch' : 'English';
}

function formatVisibility(visibility) {
  return visibility === 'private' ? 'Private' : 'Public';
}

function fullJoinUrl(room) {
  return new URL(room.joinUrl, window.location.origin).toString();
}

function getCurrentPlayer(room, credentials) {
  return room?.players?.find((player) => player.id === credentials?.id) || null;
}

function isMyTurn(room, credentials) {
  return Boolean(room?.status === 'playing' && room?.round?.currentTurnPlayerId && room.round.currentTurnPlayerId === credentials?.id);
}

function getTurnCopy(room, credentials) {
  if (room?.status !== 'playing' || !room?.round?.currentTurnPlayerName) {
    return '';
  }

  if (isMyTurn(room, credentials)) {
    return 'Your turn — pick a letter for the posse.';
  }

  return `${room.round.currentTurnPlayerName} is up — wait for their guess.`;
}


function parseRoomPath(value) {
  const trimmed = String(value || '').trim();

  if (!trimmed) {
    return null;
  }

  try {
    const url = new URL(trimmed, window.location.origin);
    const match = url.pathname.match(/^\/room\/([a-z0-9]+)$/i);
    if (match) {
      return `/room/${match[1]}`;
    }
  } catch {
    // ignore
  }

  const roomId = trimmed.replace(/^\/?room\//, '');
  if (/^[a-z0-9]+$/i.test(roomId)) {
    return `/room/${roomId}`;
  }

  return null;
}

function renderMessage(message) {
  return message ? `<div class="message-banner">${escapeHtml(message)}</div>` : '';
}

function renderWordSlots(room) {
  const letters = room.round?.maskedWord || [];
  return letters
    .map((letter) => `<span class="word-slot ${letter !== '_' ? 'revealed' : ''}">${letter === '_' ? '&nbsp;' : escapeHtml(letter)}</span>`)
    .join('');
}

function renderKeyboard(room, credentials) {
  const guessed = new Set(room.round?.guessedLetters || []);
  const locked = room.status !== 'playing' || !isMyTurn(room, credentials);

  return 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
    .split('')
    .map((letter) => {
      const lower = letter.toLowerCase();
      const disabled = guessed.has(lower) || locked;
      const correct = room.round?.correctLetters?.includes(lower);
      const wrong = room.round?.wrongLetters?.includes(lower);
      return `<button class="letter-button ${correct ? 'correct' : ''} ${wrong ? 'wrong' : ''}" data-guess-letter="${lower}" ${disabled ? 'disabled' : ''}>${letter}</button>`;
    })
    .join('');
}

function renderPlayers(room, credentials) {
  return room.players
    .map((player) => {
      const isYou = credentials?.id === player.id;
      const status = player.currentTurn ? (isYou ? 'Your turn' : 'Up now') : player.connected ? 'Ready' : 'Away';
      return `<li class="player-pill ${player.connected ? 'online' : 'offline'} ${player.currentTurn ? 'current-turn' : ''}">
        <span>${escapeHtml(player.name)}${isYou ? ' (You)' : ''}${player.isHost ? ' ⭐' : ''}</span>
        <span>${escapeHtml(status)}</span>
      </li>`;
    })
    .join('');
}

function renderHangmanScene(room) {
  const stage = room.round?.wrongCount || 0;
  const outcome = room.round?.outcome || 'ongoing';

  return `
    <section class="scene-card" data-stage="${stage}" data-outcome="${outcome}" data-event="${room.event?.type || ''}">
      <div class="scene-horizon"></div>
      <div class="dust puff-a"></div>
      <div class="dust puff-b"></div>
      <div class="gallows-sway">
        <div class="gallows-post"></div>
        <div class="gallows-beam"></div>
        <div class="gallows-brace"></div>
        <div class="gallows-rope"></div>
        <div class="gallows-sign">Dusty Letters</div>
        <div class="hangman-figure dalton-figure">
          <span class="figure-part head"></span>
          <span class="figure-part body"></span>
          <span class="figure-part arm arm-left"></span>
          <span class="figure-part arm arm-right"></span>
          <span class="figure-part leg leg-left"></span>
          <span class="figure-part leg leg-right"></span>
        </div>
      </div>
      <div class="scene-copy">
        <span class="badge">${escapeHtml(formatLanguage(room.language))}</span>
        <span class="badge">${escapeHtml(formatVisibility(room.visibility))}</span>
        <p>${room.status === 'waiting' ? 'A breeze rolls through town while your posse waits for a second rider.' : 'A lanky Dalton-style outlaw sways in the wind while each turn raises the stakes.'}</p>
      </div>
    </section>
  `;
}

function renderLobby() {
  const roomsMarkup = state.lobbyRooms.length
    ? state.lobbyRooms
        .map(
          (room) => `
          <article class="room-card">
            <div>
              <div class="room-card__topline">
                <span class="room-card__title">${escapeHtml(room.name)}</span>
                <span class="badge">${escapeHtml(formatLanguage(room.language))}</span>
              </div>
              <p class="room-card__meta">${escapeHtml(room.hostName)} is holding a seat • ${room.playerCount}/${room.maxPlayers} riders</p>
            </div>
            <button class="action-button secondary" data-join-room="${room.id}">Join table</button>
          </article>
        `,
        )
        .join('')
    : '<div class="empty-card">No public tables are open in the saloon right now. Start one yourself or share a private trail link.</div>';

  appRoot.innerHTML = `
    <div class="shell">
      <section class="hero-card">
        <div>
          <p class="eyebrow">Lucky-western co-op hangman</p>
          <h1>Dusty Letters</h1>
          <p class="hero-copy">Step into the saloon, open a table, share the trail link, or jump into any waiting posse. Dutch or English, public or private — the town board is open.</p>
          ${renderMessage(state.lobbyMessage)}
        </div>
        <div class="hero-actions">
          <label class="field">
            <span>Your rider name</span>
            <input id="lobby-name" name="name" maxlength="24" placeholder="Jeroen" value="${escapeHtml(state.playerName)}" />
          </label>
          <button class="action-button" data-random-join>Join random table</button>
        </div>
      </section>

      <div class="layout-grid">
        <section class="panel-card create-card">
          <h2>Open a new table</h2>
          <form id="create-room-form" class="stacked-form">
            <label class="field">
              <span>Visibility</span>
              <select name="visibility">
                <option value="public">Public — listed in the saloon</option>
                <option value="private">Private — trail link only</option>
              </select>
            </label>
            <label class="field">
              <span>Language</span>
              <select name="language">
                <option value="english">English</option>
                <option value="dutch">Dutch</option>
              </select>
            </label>
            <button class="action-button" type="submit">Open table</button>
          </form>
        </section>

        <section class="panel-card link-card">
          <h2>Ride by trail link</h2>
          <form id="join-link-form" class="stacked-form">
            <label class="field">
              <span>Paste table link or table id</span>
              <input name="roomLink" placeholder="https://.../room/abcd1234" />
            </label>
            <button class="action-button secondary" type="submit">Open table</button>
          </form>
        </section>
      </div>

      <section class="panel-card board-card">
        <div class="board-heading">
          <div>
            <p class="eyebrow">Saloon board</p>
            <h2>Public tables waiting for riders</h2>
          </div>
        </div>
        <div class="room-board">${roomsMarkup}</div>
      </section>
    </div>
  `;
}

function renderRoomPage() {
  const roomId = getRoomIdFromPath();
  const credentials = getSavedCredentials(roomId);
  const access = state.roomAccess;
  const room = state.room || access?.room;

  if (!access?.found) {
    appRoot.innerHTML = `
      <div class="shell single-column">
        <section class="panel-card">
          <h1>That trail went cold</h1>
          <p>The table link no longer points to an active posse.</p>
          <a class="action-button" href="/">Back to saloon</a>
        </section>
      </div>
    `;
    return;
  }

  if (!access.knownPlayer && access.joinable) {
    appRoot.innerHTML = `
      <div class="shell room-shell">
        <section class="panel-card join-card">
          <p class="eyebrow">Join table</p>
          <h1>${escapeHtml(room.name)}</h1>
          <p>${escapeHtml(formatLanguage(room.language))} • ${escapeHtml(formatVisibility(room.visibility))} table • ${room.playerCount}/${room.maxPlayers} riders</p>
          ${renderMessage(state.roomMessage)}
          <form id="join-room-form" class="stacked-form">
            <label class="field">
              <span>Your rider name</span>
              <input name="name" maxlength="24" value="${escapeHtml(state.playerName)}" placeholder="Cowpoke" />
            </label>
            <button class="action-button" type="submit">Join this table</button>
          </form>
          <a class="action-button secondary" href="/">Back to saloon</a>
        </section>
      </div>
    `;
    return;
  }

  if (!access.knownPlayer && !access.joinable) {
    appRoot.innerHTML = `
      <div class="shell room-shell">
        <section class="panel-card join-card">
          <h1>${escapeHtml(room.name)}</h1>
          <p>This table is already full or the round is underway.</p>
          <a class="action-button" href="/">Back to saloon</a>
        </section>
      </div>
    `;
    return;
  }

  const currentPlayer = getCurrentPlayer(room, credentials);
  const myTurn = isMyTurn(room, credentials);
  const turnCopy = getTurnCopy(room, credentials);
  const statusCopy =
    room.status === 'waiting'
      ? 'Waiting for one more rider to step into town.'
      : room.status === 'finished'
        ? room.round?.outcome === 'won'
          ? 'You wrangled the word.'
          : `The word got away: ${room.round?.revealedWord || ''}`
        : turnCopy;

  appRoot.innerHTML = `
    <div class="shell room-shell">
      <section class="panel-card room-header-card">
        <div>
          <p class="eyebrow">Table ${escapeHtml(room.code)}</p>
          <h1>${escapeHtml(room.name)}</h1>
          <p class="subtle">${escapeHtml(statusCopy)}</p>
        </div>
        <div class="header-actions">
          <span class="badge">${escapeHtml(formatLanguage(room.language))}</span>
          <span class="badge">${escapeHtml(formatVisibility(room.visibility))}</span>
          <button class="action-button secondary" data-copy-link>Copy table link</button>
          <button class="action-button secondary" data-leave-table>Back to saloon</button>
        </div>
      </section>

      ${renderMessage(state.roomMessage)}

      <div class="room-layout">
        <div class="room-main">
          ${renderHangmanScene(room)}

          <section class="panel-card puzzle-card ${room.event?.type === 'correct-guess' ? 'pulse-good' : ''} ${room.event?.type === 'wrong-guess' ? 'pulse-bad' : ''}">
            ${room.status === 'playing' ? `<div class="turn-banner ${myTurn ? 'your-turn' : 'their-turn'}">${escapeHtml(turnCopy)}</div>` : ''}
            <div class="word-row">${renderWordSlots(room)}</div>
            <div class="status-row">
              <span>Wrong guesses: ${room.round?.wrongCount || 0}/${room.round?.maxWrongGuesses || 6}</span>
              <span>Guessed letters: ${(room.round?.guessedLetters || []).map((letter) => letter.toUpperCase()).join(' • ') || 'None yet'}</span>
            </div>
            ${room.status === 'finished' ? `<div class="result-banner ${room.round?.outcome === 'won' ? 'won' : 'lost'}">${room.round?.outcome === 'won' ? 'Victory at sundown!' : `Busted! The word was ${escapeHtml(room.round?.revealedWord || '')}.`}</div>` : ''}
          </section>

          <section class="panel-card keyboard-card ${myTurn ? 'keyboard-live' : 'keyboard-locked'}">
            <div class="keyboard-grid">${renderKeyboard(room, credentials)}</div>
            <p class="subtle">${room.status !== 'playing' ? 'The keyboard wakes up when the round begins.' : myTurn ? 'Your move — use your keyboard or tap a letter tile.' : `${escapeHtml(room.round?.currentTurnPlayerName || 'The other player')} is thinking. You can watch the board update live.`}</p>
          </section>
        </div>

        <aside class="room-sidebar">
          <section class="panel-card players-card">
            <h2>Posse</h2>
            <ul class="player-list">${renderPlayers(room, credentials)}</ul>
          </section>

          <section class="panel-card share-card">
            <h2>Share this table</h2>
            <p class="share-url">${escapeHtml(fullJoinUrl(room))}</p>
            <button class="action-button secondary" data-copy-link>Copy trail link</button>
          </section>

          <section class="panel-card rematch-card">
            <h2>Ride again</h2>
            <p>If the round is over, start another one with the same table and language.</p>
            <button class="action-button" data-rematch ${room.status === 'playing' || room.playerCount < 2 || !currentPlayer ? 'disabled' : ''}>Start rematch</button>
          </section>
        </aside>
      </div>
    </div>
  `;
}

async function loadLobby() {
  const { rooms } = await api('/api/rooms');
  state.lobbyRooms = rooms;
  renderLobby();
}

function ensureLobbySocket() {
  if (state.lobbySocket) {
    return;
  }

  state.lobbySocket = io({
    auth: { mode: 'lobby' },
    transports: ['websocket'],
  });
  state.lobbySocket.on('lobby:update', ({ rooms }) => {
    state.lobbyRooms = rooms;
    if (!isRoomPage()) {
      renderLobby();
    }
  });
}

async function loadRoomPage() {
  const roomId = getRoomIdFromPath();
  const credentials = getSavedCredentials(roomId);
  const query = credentials ? `?playerId=${encodeURIComponent(credentials.id)}&token=${encodeURIComponent(credentials.token)}` : '';
  const access = await api(`/api/rooms/${roomId}${query}`).catch((error) => ({ found: false, error: error.message }));

  state.roomAccess = access;
  state.room = access.room || null;
  renderRoomPage();

  if (access.knownPlayer && credentials) {
    connectRoomSocket(roomId, credentials);
  }
}

function connectRoomSocket(roomId, credentials) {
  if (state.roomSocket) {
    state.roomSocket.disconnect();
  }

  const socket = io({
    auth: {
      roomId,
      playerId: credentials.id,
      token: credentials.token,
    },
    transports: ['websocket'],
  });

  socket.on('connect_error', (error) => {
    state.roomMessage = error.message || 'Unable to reconnect to the room.';
    renderRoomPage();
  });

  socket.on('room:update', ({ room }) => {
    state.room = room;
    state.roomAccess = {
      ...(state.roomAccess || {}),
      found: true,
      knownPlayer: true,
      joinable: room.canJoin,
      room,
      player: credentials,
    };
    renderRoomPage();
  });

  socket.on('room:closed', () => {
    state.roomAccess = { found: false };
    state.room = null;
    renderRoomPage();
  });

  state.roomSocket = socket;
}

function requirePlayerName() {
  const nameInput = document.querySelector('#lobby-name');
  const name = (nameInput?.value || state.playerName || '').trim();

  if (!name) {
    throw new Error('Pick a rider name first.');
  }

  savePlayerName(name);
  return name;
}

async function handleCreateRoom(event) {
  event.preventDefault();
  try {
    const name = requirePlayerName();
    const form = event.target;
    const formData = new FormData(form);
    const payload = Object.fromEntries(formData.entries());
    const data = await api('/api/rooms', {
      method: 'POST',
      body: JSON.stringify({ ...payload, name }),
    });

    saveCredentials(data.room.id, data.player);
    window.location.href = `/room/${data.room.id}`;
  } catch (error) {
    state.lobbyMessage = error.message;
    renderLobby();
  }
}

async function handleJoinRandom() {
  try {
    const name = requirePlayerName();
    const data = await api('/api/rooms/random/join', {
      method: 'POST',
      body: JSON.stringify({ name }),
    });

    saveCredentials(data.room.id, data.player);
    window.location.href = `/room/${data.room.id}`;
  } catch (error) {
    state.lobbyMessage = error.message;
    renderLobby();
  }
}

async function handleJoinListedRoom(roomId) {
  try {
    const name = requirePlayerName();
    const data = await api(`/api/rooms/${roomId}/join`, {
      method: 'POST',
      body: JSON.stringify({ name }),
    });

    saveCredentials(data.room.id, data.player);
    window.location.href = `/room/${data.room.id}`;
  } catch (error) {
    state.lobbyMessage = error.message;
    renderLobby();
  }
}

function handleJoinLink(event) {
  event.preventDefault();
  const form = event.target;
  const formData = new FormData(form);
  const path = parseRoomPath(formData.get('roomLink'));

  if (!path) {
    state.lobbyMessage = 'Paste a valid room link or room id.';
    renderLobby();
    return;
  }

  window.location.href = path;
}

async function handleJoinRoom(event) {
  event.preventDefault();
  try {
    const roomId = getRoomIdFromPath();
    const form = event.target;
    const formData = new FormData(form);
    const name = String(formData.get('name') || '').trim() || state.playerName;

    if (!name) {
      throw new Error('Pick a rider name first.');
    }

    savePlayerName(name);

    const data = await api(`/api/rooms/${roomId}/join`, {
      method: 'POST',
      body: JSON.stringify({ name }),
    });

    saveCredentials(data.room.id, data.player);
    state.roomMessage = '';
    await loadRoomPage();
  } catch (error) {
    state.roomMessage = error.message;
    renderRoomPage();
  }
}

async function copyRoomLink() {
  const room = state.room || state.roomAccess?.room;
  if (!room) {
    return;
  }

  try {
    await navigator.clipboard.writeText(fullJoinUrl(room));
    state.roomMessage = 'Trail link copied to your clipboard.';
    renderRoomPage();
  } catch {
    state.roomMessage = 'Copy failed — select the link manually.';
    renderRoomPage();
  }
}

function sendGuess(letter) {
  if (!state.roomSocket || !state.room || state.room.status !== 'playing') {
    return;
  }

  const credentials = getSavedCredentials(getRoomIdFromPath());
  if (!isMyTurn(state.room, credentials)) {
    state.roomMessage = getTurnCopy(state.room, credentials) || 'Wait for your turn.';
    renderRoomPage();
    return;
  }

  state.roomSocket.emit('guess', { letter }, (response) => {
    if (!response?.ok) {
      state.roomMessage = response?.error || 'That guess did not stick.';
      renderRoomPage();
      return;
    }

    state.roomMessage = response.duplicate ? `The letter ${letter.toUpperCase()} was already tried.` : '';
    renderRoomPage();
  });
}

function requestRematch() {
  if (!state.roomSocket) {
    return;
  }

  state.roomSocket.emit('rematch', {}, (response) => {
    if (!response?.ok) {
      state.roomMessage = response?.error || 'Rematch could not start.';
      renderRoomPage();
    }
  });
}

function leaveTable() {
  const roomId = getRoomIdFromPath();
  if (roomId) {
    clearCredentials(roomId);
  }

  state.roomSocket?.disconnect();
  state.roomSocket = null;
  state.room = null;
  state.roomAccess = null;
  state.roomMessage = '';
  window.location.href = '/';
}


document.addEventListener('submit', (event) => {
  if (event.target.matches('#create-room-form')) {
    handleCreateRoom(event);
  }

  if (event.target.matches('#join-link-form')) {
    handleJoinLink(event);
  }

  if (event.target.matches('#join-room-form')) {
    handleJoinRoom(event);
  }
});

document.addEventListener('click', (event) => {
  const randomButton = event.target.closest('[data-random-join]');
  if (randomButton) {
    handleJoinRandom();
  }

  const joinButton = event.target.closest('[data-join-room]');
  if (joinButton) {
    handleJoinListedRoom(joinButton.dataset.joinRoom);
  }

  const letterButton = event.target.closest('[data-guess-letter]');
  if (letterButton) {
    sendGuess(letterButton.dataset.guessLetter);
  }

  const copyButton = event.target.closest('[data-copy-link]');
  if (copyButton) {
    copyRoomLink();
  }

  const rematchButton = event.target.closest('[data-rematch]');
  if (rematchButton) {
    requestRematch();
  }

  const leaveButton = event.target.closest('[data-leave-table]');
  if (leaveButton) {
    leaveTable();
  }
});

document.addEventListener('input', (event) => {
  if (event.target.matches('#lobby-name')) {
    savePlayerName(event.target.value);
  }
});

document.addEventListener('keydown', (event) => {
  if (!isRoomPage() || !state.room || state.room.status !== 'playing') {
    return;
  }

  const activeElement = document.activeElement;
  if (activeElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(activeElement.tagName)) {
    return;
  }

  const letter = event.key.toLowerCase();
  if (/^[a-z]$/.test(letter)) {
    sendGuess(letter);
  }
});

async function boot() {
  if (isRoomPage()) {
    await loadRoomPage();
  } else {
    await loadLobby();
    ensureLobbySocket();
  }
}

boot();
