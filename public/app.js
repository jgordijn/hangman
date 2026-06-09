import {
  extractRoomId,
  statusMessage,
  canGuess,
  letterStates,
  displayedLetters,
} from '/shared/view.js';
import { MAX_WRONG_GUESSES } from '/shared/models.js';
import { renderScene } from '/scene.js';

const app = document.getElementById('app');

// --- player identity -------------------------------------------------------

function getPlayerName() {
  return localStorage.getItem('hangman-name') ?? '';
}

function setPlayerName(name) {
  localStorage.setItem('hangman-name', name);
}

// --- room session (survives refresh so the grace-period reconnect works) ---

function getSession() {
  try {
    return JSON.parse(sessionStorage.getItem('hangman-session'));
  } catch {
    return null;
  }
}

function setSession(value) {
  sessionStorage.setItem('hangman-session', JSON.stringify(value));
}

function clearSession() {
  sessionStorage.removeItem('hangman-session');
}

// --- API helpers ------------------------------------------------------------

async function api(path, options = {}) {
  const res = await fetch(path, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  const body = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, body };
}

// --- routing ----------------------------------------------------------------

let teardown = null;

function navigate(path) {
  history.pushState({}, '', path);
  route();
}

function route() {
  if (teardown) {
    teardown();
    teardown = null;
  }
  const match = location.pathname.match(/^\/room\/([a-z0-9]+)/);
  if (match) {
    enterRoom(match[1]);
  } else {
    showLobby();
  }
}

window.addEventListener('popstate', route);

// --- toast messages ---------------------------------------------------------

function toast(message) {
  const note = document.createElement('div');
  note.className = 'toast';
  note.textContent = message;
  document.body.append(note);
  setTimeout(() => note.remove(), 4000);
}

// --- lobby (the saloon) -----------------------------------------------------

function lobbyTemplate() {
  return `
    <header class="masthead">
      <h1 class="game-title">The Word Gallows</h1>
      <p class="tagline">A two-outlaw game of letters &amp; rope</p>
    </header>
    <section class="panel identity-panel">
      <label for="player-name">Your outlaw name</label>
      <input id="player-name" maxlength="20" placeholder="Stranger" value="${getPlayerName()}" />
    </section>
    <section class="panel actions-panel">
      <button id="create-room" class="btn btn-primary">Open a Table</button>
      <button id="join-random" class="btn btn-secondary">Join Any Table</button>
      <form id="join-by-link" class="join-form">
        <input id="room-link" placeholder="Paste a table link or code" />
        <button type="submit" class="btn btn-secondary">Join</button>
      </form>
    </section>
    <section class="panel rooms-panel">
      <h2>Tables waiting for a partner</h2>
      <ul id="room-list" class="room-list"></ul>
      <p id="no-rooms" class="empty-note" hidden>No open tables right now — open one yourself!</p>
    </section>
  `;
}

function languageLabel(language) {
  return language === 'nl' ? 'Nederlands' : 'English';
}

let lastRoomsJson = null;

function renderRoomList(rooms) {
  const list = document.getElementById('room-list');
  const empty = document.getElementById('no-rooms');
  if (!list) return;
  // Re-render only on change so entrance animations don't replay every poll.
  const json = JSON.stringify(rooms);
  if (json === lastRoomsJson) return;
  lastRoomsJson = json;
  empty.hidden = rooms.length > 0;
  list.innerHTML = rooms
    .map(
      (room) => `
      <li class="room-card" data-room-id="${room.id}">
        <span class="room-host">${room.hostName}'s table</span>
        <span class="room-language badge">${languageLabel(room.language)}</span>
        <button class="btn btn-join" data-room-id="${room.id}">Take a seat</button>
      </li>`
    )
    .join('');
}

async function refreshRooms() {
  const { ok, body } = await api('/api/rooms');
  if (ok) {
    renderRoomList(body.rooms);
  }
}

async function joinRoom(roomId) {
  const { ok, body } = await api(`/api/rooms/${roomId}/join`, {
    method: 'POST',
    body: JSON.stringify({ playerName: getPlayerName() }),
  });
  if (!ok) {
    toast(body.message ?? 'That table is unavailable');
    refreshRooms();
    return;
  }
  setSession({ roomId: body.room.id, playerId: body.playerId });
  navigate(`/room/${body.room.id}`);
}

function showLobby() {
  app.innerHTML = lobbyTemplate();
  app.className = 'screen-lobby';
  lastRoomsJson = null;

  const nameInput = document.getElementById('player-name');
  nameInput.addEventListener('input', () => setPlayerName(nameInput.value));

  document.getElementById('create-room').addEventListener('click', showCreateRoom);

  document.getElementById('join-random').addEventListener('click', async () => {
    const { ok, body } = await api('/api/rooms/random/join', {
      method: 'POST',
      body: JSON.stringify({ playerName: getPlayerName() }),
    });
    if (!ok) {
      toast(body.message ?? 'No open tables right now');
      refreshRooms();
      return;
    }
    setSession({ roomId: body.room.id, playerId: body.playerId });
    navigate(`/room/${body.room.id}`);
  });

  document.getElementById('join-by-link').addEventListener('submit', (event) => {
    event.preventDefault();
    const roomId = extractRoomId(document.getElementById('room-link').value);
    if (!roomId) {
      toast('That does not look like a table link');
      return;
    }
    navigate(`/room/${roomId}`);
  });

  app.addEventListener('click', (event) => {
    const button = event.target.closest('.btn-join');
    if (button) {
      joinRoom(button.dataset.roomId);
    }
  });

  refreshRooms();
  const poller = setInterval(refreshRooms, 4000);
  teardown = () => clearInterval(poller);
}

// --- room creation (task 4.2) ------------------------------------------------

function showCreateRoom() {
  const dialog = document.createElement('dialog');
  dialog.className = 'create-dialog panel';
  dialog.innerHTML = `
    <form id="create-form" method="dialog">
      <h2>Open a new table</h2>
      <fieldset class="choice-group">
        <legend>Who can find it?</legend>
        <label class="choice">
          <input type="radio" name="visibility" value="public" checked />
          <span>Public — listed in the saloon</span>
        </label>
        <label class="choice">
          <input type="radio" name="visibility" value="private" />
          <span>Private — invite by link only</span>
        </label>
      </fieldset>
      <fieldset class="choice-group">
        <legend>Word language</legend>
        <label class="choice">
          <input type="radio" name="language" value="en" checked />
          <span>English</span>
        </label>
        <label class="choice">
          <input type="radio" name="language" value="nl" />
          <span>Nederlands</span>
        </label>
      </fieldset>
      <div class="dialog-actions">
        <button type="button" id="create-cancel" class="btn btn-secondary">Never mind</button>
        <button type="submit" class="btn btn-primary">Open the table</button>
      </div>
    </form>
  `;
  document.body.append(dialog);
  dialog.addEventListener('close', () => dialog.remove());
  dialog.querySelector('#create-cancel').addEventListener('click', () => dialog.close());

  dialog.querySelector('#create-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = new FormData(event.target);
    const { ok, body } = await api('/api/rooms', {
      method: 'POST',
      body: JSON.stringify({
        visibility: form.get('visibility'),
        language: form.get('language'),
        playerName: getPlayerName(),
      }),
    });
    dialog.close();
    if (!ok) {
      toast(body.message ?? 'Could not open a table');
      return;
    }
    setSession({ roomId: body.room.id, playerId: body.playerId, roomUrl: body.roomUrl });
    navigate(`/room/${body.room.id}`);
  });

  dialog.showModal();
}

// --- room flow (tasks 4.3 / 4.4 / 4.5 / 4.6) ---------------------------------

const ALPHABET = 'abcdefghijklmnopqrstuvwxyz'.split('');

function unavailableTemplate(message) {
  return `
    <section class="panel">
      <h2>This table is unavailable</h2>
      <p>${message}</p>
      <button id="back-to-lobby" class="btn btn-primary">Back to the saloon</button>
    </section>
  `;
}

function showUnavailable(message) {
  app.className = 'screen-room';
  app.innerHTML = unavailableTemplate(message);
  document.getElementById('back-to-lobby').addEventListener('click', () => navigate('/'));
}

async function enterRoom(roomId) {
  app.className = 'screen-room';
  app.innerHTML = '<p class="empty-note">Approaching the table…</p>';

  let session = getSession();
  if (!session || session.roomId !== roomId) {
    const { ok, status, body } = await api(`/api/rooms/${roomId}/join`, {
      method: 'POST',
      body: JSON.stringify({ playerName: getPlayerName() }),
    });
    if (!ok) {
      showUnavailable(
        status === 404
          ? 'This table no longer exists — the players have ridden off.'
          : body.message ?? 'This table cannot be joined right now.'
      );
      return;
    }
    session = { roomId: body.room.id, playerId: body.playerId };
    setSession(session);
  }

  connectRoom(session);
}

function connectRoom(session) {
  const protocol = location.protocol === 'https:' ? 'wss' : 'ws';
  const socket = new WebSocket(
    `${protocol}://${location.host}/ws?roomId=${session.roomId}&playerId=${session.playerId}`
  );
  let leftOnPurpose = false;

  socket.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    if (message.type === 'state') {
      renderRoom(message.room, session, socket);
      return;
    }
    if (message.code === 'ROOM_NOT_FOUND' || message.code === 'NOT_IN_ROOM') {
      leftOnPurpose = true;
      clearSession();
      showUnavailable('Your seat at this table is gone.');
      return;
    }
    toast(message.message);
  });

  socket.addEventListener('close', () => {
    // Try to ride back in after a brief connection hiccup.
    if (!leftOnPurpose && getSession()?.roomId === session.roomId) {
      setTimeout(() => {
        if (location.pathname === `/room/${session.roomId}`) {
          connectRoom(session);
        }
      }, 1000);
    }
  });

  teardown = () => {
    leftOnPurpose = true;
    currentGame = null;
    socket.close();
  };
}

function wordTilesTemplate(round, prevMasked) {
  return displayedLetters(round)
    .map((letter, i) => {
      const fresh = letter && prevMasked && prevMasked[i] === null;
      const classes = `tile ${letter ? 'tile-revealed' : 'tile-hidden'}${fresh ? ' tile-new' : ''}`;
      return `<span class="${classes}">${letter ?? ''}</span>`;
    })
    .join('');
}

function keyboardTemplate(room, playerId) {
  const states = letterStates(room.round);
  const enabled = canGuess(room, playerId);
  return ALPHABET.map((letter) => {
    const state = states[letter] ?? 'unused';
    const disabled = !enabled || state !== 'unused' ? 'disabled' : '';
    return `<button class="key key-${state}" data-letter="${letter}" ${disabled}>${letter}</button>`;
  }).join('');
}

function waitingTemplate(roomLink) {
  return `
    <section class="panel share-panel">
      <h2>Waiting for a second outlaw…</h2>
      <p>Send this link to your partner so they can take the other seat:</p>
      <div class="share-row">
        <input id="room-link-share" readonly value="${roomLink}" />
        <button id="copy-link" class="btn btn-secondary">Copy link</button>
      </div>
    </section>
  `;
}

function roomTemplate(room, playerId, roomLink, diff) {
  const language = languageLabel(room.language);
  const me = room.players.find((p) => p.id === playerId);
  const partner = room.players.find((p) => p.id !== playerId);
  return `
    <header class="room-header">
      <h1 class="game-title game-title-small">The Word Gallows</h1>
      <span class="badge">${language}</span>
      <span class="players-badge">
        ${me.name}${partner ? ` &amp; ${partner.name}${partner.connected ? '' : ' (away)'}` : ''}
      </span>
      <button id="leave-room" class="btn btn-secondary btn-leave">Leave table</button>
    </header>
    ${room.status === 'waiting' ? waitingTemplate(roomLink) : ''}
    <section class="panel scene-panel ${diff.wrongGuess ? 'scene-shake' : ''}">
      <div id="gallows-scene" class="gallows-scene" data-wrong="${room.round?.wrongGuesses ?? 0}"></div>
      <p class="wrong-count">Wrong guesses: ${room.round?.wrongGuesses ?? 0} / ${MAX_WRONG_GUESSES}</p>
    </section>
    <p id="status-line" class="status-line">${statusMessage(room, playerId)}</p>
    ${room.round ? `<div class="word-row">${wordTilesTemplate(room.round, diff.prevMasked)}</div>` : ''}
    <div id="keyboard" class="keyboard">${keyboardTemplate(room, playerId)}</div>
    ${room.status === 'finished' ? roundEndTemplate(room) : ''}
  `;
}

function roundEndTemplate(room) {
  const won = room.round.outcome === 'won';
  return `
    <section class="panel round-end ${won ? 'round-won' : 'round-lost'}">
      <h2>${won ? 'The outlaw walks free!' : 'The trapdoor drops…'}</h2>
      <p>The word was <strong class="revealed-word">${room.round.word}</strong>.</p>
      <button id="rematch" class="btn btn-primary">Deal another round</button>
    </section>
  `;
}

let currentGame = null;

// Compares the previous snapshot of the same round so feedback animations
// only fire on real changes, not on refreshes or reconnects.
function diffRound(prevRoom, room) {
  const sameRound =
    prevRoom?.id === room.id &&
    prevRoom.round &&
    room.round &&
    prevRoom.round.maskedWord.length === room.round.maskedWord.length &&
    prevRoom.round.guessedLetters.length <= room.round.guessedLetters.length;
  if (!sameRound) {
    return { prevMasked: null, wrongGuess: false };
  }
  return {
    prevMasked: prevRoom.round.maskedWord,
    wrongGuess: room.round.wrongGuesses > prevRoom.round.wrongGuesses,
  };
}

document.addEventListener('keydown', (event) => {
  if (!currentGame || event.metaKey || event.ctrlKey || event.altKey) return;
  if (event.target.tagName === 'INPUT') return;
  const letter = event.key.toLowerCase();
  const { room, session, socket } = currentGame;
  if (
    /^[a-z]$/.test(letter) &&
    canGuess(room, session.playerId) &&
    !room.round.guessedLetters.includes(letter)
  ) {
    socket.send(JSON.stringify({ type: 'guess', letter }));
  }
});

function renderRoom(room, session, socket) {
  const diff = diffRound(currentGame?.room, room);
  currentGame = { room, session, socket };
  const roomLink = location.href;
  app.className = `screen-room room-${room.status}`;
  app.innerHTML = roomTemplate(room, session.playerId, roomLink, diff);
  renderScene(document.getElementById('gallows-scene'), room.round, {
    animatePart: diff.wrongGuess,
  });

  document.getElementById('copy-link')?.addEventListener('click', async () => {
    await navigator.clipboard.writeText(roomLink);
    toast('Link copied — go rustle up a partner!');
  });

  document.getElementById('keyboard').addEventListener('click', (event) => {
    const key = event.target.closest('.key:not([disabled])');
    if (key) {
      socket.send(JSON.stringify({ type: 'guess', letter: key.dataset.letter }));
    }
  });

  document.getElementById('rematch')?.addEventListener('click', () => {
    socket.send(JSON.stringify({ type: 'rematch' }));
  });

  document.getElementById('leave-room').addEventListener('click', () => {
    socket.send(JSON.stringify({ type: 'leave' }));
    clearSession();
    navigate('/');
  });
}

route();
