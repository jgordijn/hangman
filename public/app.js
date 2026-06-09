import { extractRoomId } from '/shared/view.js';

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

function renderRoomList(rooms) {
  const list = document.getElementById('room-list');
  const empty = document.getElementById('no-rooms');
  if (!list) return;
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

// --- room flow (tasks 4.3 / 4.4 / 4.5) ---------------------------------------

function enterRoom(roomId) {
  app.className = 'screen-room';
  app.innerHTML = `<p class="empty-note">Table ${roomId} — gameplay arrives in the next tasks.</p>`;
}

route();
