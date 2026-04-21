/* ====== STATE ====== */
const state = {
  view: 'lobby',
  player: null,
  room: null,
  ws: null,
  lobbyRooms: [],
  guessError: null,
};

const API_PREFIX = '';

/* ====== API ====== */
async function apiGet(path) {
  const res = await fetch(`${API_PREFIX}${path}`);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

async function apiPost(path, body) {
  const res = await fetch(`${API_PREFIX}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

/* ====== WEBSOCKET ====== */
function connectWs(roomId, playerId) {
  if (state.ws) {
    state.ws.close();
  }

  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const wsUrl = `${protocol}//${window.location.host}?roomId=${roomId}&playerId=${playerId}`;
  const ws = new WebSocket(wsUrl);

  ws.onopen = () => {
    console.log('WS connected');
  };

  ws.onmessage = (event) => {
    try {
      const msg = JSON.parse(event.data);
      handleWsMessage(msg);
    } catch (e) {
      console.error('WS message error', e);
    }
  };

  ws.onclose = () => {
    state.ws = null;
    if (state.room && state.view !== 'lobby') {
      navigate('lobby');
      state.room = null;
      state.player = null;
      render();
    }
  };

  ws.onerror = (err) => {
    console.error('WS error', err);
  };

  state.ws = ws;
}

function handleWsMessage(msg) {
  if (msg.type === 'roomUpdate') {
    state.room = msg.room;
    if (msg.room.status === 'playing' && state.view === 'waiting') {
      state.view = 'playing';
    }
    if (msg.room.status === 'playing' && state.view === 'roundEnd') {
      state.view = 'playing';
    }
    if (msg.room.status === 'finished' && state.view === 'playing') {
      state.view = 'roundEnd';
    }
    render();
  } else if (msg.type === 'guessError') {
    state.guessError = msg.error;
    render();
  }
}

function wsSend(message) {
  if (state.ws && state.ws.readyState === WebSocket.OPEN) {
    state.ws.send(JSON.stringify(message));
  }
}

/* ====== NAVIGATION ====== */
function navigate(view) {
  state.view = view;
  state.guessError = null;
  if (view === 'lobby') {
    startLobbyPolling();
  } else {
    stopLobbyPolling();
  }
  render();
}

/* ====== RENDER ====== */
function render() {
  const app = document.getElementById('app');
  app.innerHTML = '';

  app.appendChild(createDustOverlay());

  switch (state.view) {
    case 'lobby':
      app.appendChild(renderLobby());
      break;
    case 'createRoom':
      app.appendChild(renderCreateRoom());
      break;
    case 'waiting':
      app.appendChild(renderWaitingRoom());
      break;
    case 'playing':
      app.appendChild(renderGameplay());
      break;
    case 'roundEnd':
      app.appendChild(renderRoundEnd());
      break;
    default:
      app.appendChild(renderLobby());
  }
}

/* ====== LOBBY ====== */
function renderLobby() {
  const container = document.createElement('div');
  container.className = 'wanted-border';

  const header = document.createElement('div');
  header.className = 'saloon-header';
  header.innerHTML = `
    <h1>Hangman Saloon</h1>
    <p class="subtitle">"Where letters hang and outlaws swing"</p>
  `;
  container.appendChild(header);

  const joinForm = document.createElement('div');
  joinForm.className = 'join-form';
  joinForm.innerHTML = `
    <input type="text" id="join-code" placeholder="Room code" maxlength="6">
    <button class="western-btn secondary" id="btn-join-code">Join by Code</button>
  `;
  container.appendChild(joinForm);

  const actions = document.createElement('div');
  actions.className = 'lobby-actions';
  actions.innerHTML = `
    <button class="western-btn primary" id="btn-create">Create Room</button>
    <button class="western-btn" id="btn-random">Join Random Room</button>
  `;
  container.appendChild(actions);

  const roomListSection = document.createElement('div');
  roomListSection.innerHTML = `<h2 style="text-align:center;margin:16px 0;">Public Tables</h2>`;

  const roomList = document.createElement('div');
  roomList.className = 'room-list';
  roomList.id = 'room-list';

  if (state.lobbyRooms.length === 0) {
    roomList.innerHTML = `<div class="empty-lobby">No public tables waiting... Be the first to open one!</div>`;
  } else {
    state.lobbyRooms.forEach(room => {
      const card = document.createElement('div');
      card.className = 'room-card';
      card.innerHTML = `
        <div class="room-info">
          <span class="badge badge-${room.language}">${room.language}</span>
          <span class="badge badge-${room.visibility}">${room.visibility}</span>
          <span>Table #${room.code}</span>
          <span>${room.playerCount}/${room.maxPlayers} players</span>
        </div>
        <button class="western-btn secondary" data-room-id="${room.id}">Join</button>
      `;
      const joinBtn = card.querySelector('button');
      joinBtn.onclick = () => handleJoinRoom(room.id);
      roomList.appendChild(card);
    });
  }

  roomListSection.appendChild(roomList);
  container.appendChild(roomListSection);

  // Event listeners
  setTimeout(() => {
    document.getElementById('btn-create').onclick = () => navigate('createRoom');
    document.getElementById('btn-random').onclick = handleJoinRandom;
    document.getElementById('btn-join-code').onclick = handleJoinByCode;
  }, 0);

  return container;
}

let lobbyPollInterval = null;

function startLobbyPolling() {
  if (lobbyPollInterval) return;
  lobbyPollInterval = setInterval(refreshLobby, 3000);
  refreshLobby(); // initial fetch immediately
}

function stopLobbyPolling() {
  if (lobbyPollInterval) {
    clearInterval(lobbyPollInterval);
    lobbyPollInterval = null;
  }
}

async function refreshLobby() {
  try {
    const data = await apiGet('/api/lobby');
    state.lobbyRooms = data.rooms;
    if (state.view === 'lobby') {
      const roomList = document.getElementById('room-list');
      if (roomList) {
        roomList.innerHTML = '';
        if (state.lobbyRooms.length === 0) {
          roomList.innerHTML = `<div class="empty-lobby">No public tables waiting... Be the first to open one!</div>`;
        } else {
          state.lobbyRooms.forEach(room => {
            const card = document.createElement('div');
            card.className = 'room-card';
            card.innerHTML = `
              <div class="room-info">
                <span class="badge badge-${room.language}">${room.language}</span>
                <span class="badge badge-${room.visibility}">${room.visibility}</span>
                <span>Table #${room.code}</span>
                <span>${room.playerCount}/${room.maxPlayers} players</span>
              </div>
              <button class="western-btn secondary" data-room-id="${room.id}">Join</button>
            `;
            const joinBtn = card.querySelector('button');
            joinBtn.onclick = () => handleJoinRoom(room.id);
            roomList.appendChild(card);
          });
        }
      }
    }
  } catch (e) {
    console.error('Lobby refresh failed', e);
  }
}

/* ====== CREATE ROOM ====== */
function renderCreateRoom() {
  const container = document.createElement('div');
  container.className = 'wanted-border';

  container.innerHTML = `
    <div class="saloon-header">
      <h2>Open a Table</h2>
    </div>
    <div class="form-group">
      <label>Your Name</label>
      <input type="text" id="host-name" placeholder="Enter your name" value="Sheriff">
    </div>
    <div class="form-group">
      <label>Visibility</label>
      <div class="radio-group">
        <label class="radio-option">
          <input type="radio" name="visibility" value="public" checked>
          <span>Public (listed in saloon)</span>
        </label>
        <label class="radio-option">
          <input type="radio" name="visibility" value="private">
          <span>Private (invite only)</span>
        </label>
      </div>
    </div>
    <div class="form-group">
      <label>Language</label>
      <div class="radio-group">
        <label class="radio-option">
          <input type="radio" name="language" value="english" checked>
          <span>English</span>
        </label>
        <label class="radio-option">
          <input type="radio" name="language" value="dutch">
          <span>Dutch</span>
        </label>
      </div>
    </div>
    <div class="actions-row">
      <button class="western-btn primary" id="btn-create-confirm">Open Table</button>
      <button class="western-btn secondary" id="btn-cancel">Cancel</button>
    </div>
  `;

  setTimeout(() => {
    document.getElementById('btn-create-confirm').onclick = handleCreateRoom;
    document.getElementById('btn-cancel').onclick = () => navigate('lobby');
  }, 0);

  return container;
}

async function handleCreateRoom() {
  const hostName = document.getElementById('host-name').value.trim() || 'Sheriff';
  const visibility = document.querySelector('input[name="visibility"]:checked').value;
  const language = document.querySelector('input[name="language"]:checked').value;

  try {
    const data = await apiPost('/api/rooms', { hostName, visibility, language });
    state.player = data.player;
    state.room = data.room;
    connectWs(data.room.id, data.player.id);
    navigate('waiting');
  } catch (e) {
    alert(e.message);
  }
}

/* ====== WAITING ROOM ====== */
function renderWaitingRoom() {
  const container = document.createElement('div');
  container.className = 'wanted-border waiting-room';

  const room = state.room;
  const baseUrl = window.location.origin;
  const joinUrl = `${baseUrl}/?room=${room.id}`;

  container.innerHTML = `
    <h2>Waiting at the Table</h2>
    <div class="player-list" id="waiting-players"></div>
    <p style="margin:12px 0;">Table code: <strong class="western-font">${room.code}</strong></p>
    <div class="share-link">
      <input type="text" id="share-url" value="${joinUrl}" readonly>
      <button class="western-btn secondary" id="btn-copy">Copy Link</button>
    </div>
    <div class="status-message" id="waiting-status">Waiting for a second player to sit down...</div>
    <div class="actions-row">
      <button class="western-btn secondary" id="btn-leave-waiting">Back to Saloon</button>
    </div>
  `;

  setTimeout(() => {
    const playersDiv = document.getElementById('waiting-players');
    if (room && room.players) {
      room.players.forEach(p => {
        const chip = document.createElement('div');
        chip.className = 'player-chip';
        chip.textContent = p.name;
        playersDiv.appendChild(chip);
      });
    }

    document.getElementById('btn-copy').onclick = () => {
      const input = document.getElementById('share-url');
      input.select();
      navigator.clipboard.writeText(input.value).catch(() => {});
    };

    document.getElementById('btn-leave-waiting').onclick = () => {
      wsSend({ type: 'leave' });
      navigate('lobby');
      state.room = null;
    };
  }, 0);

  return container;
}

/* ====== GAMEPLAY ====== */
function renderGameplay() {
  const container = document.createElement('div');
  container.className = 'wanted-border game-container';

  const room = state.room;
  const round = room?.currentRound;

  container.innerHTML = `
    <div class="saloon-header">
      <h2>Round in Progress</h2>
    </div>
    <div class="scene-container" id="scene-container"></div>
    <div class="attempts-bar" id="attempts-bar"></div>
    <div class="word-display" id="word-display"></div>
    <div class="guessed-letters" id="guessed-letters"></div>
    <div class="turn-indicator ${round?.currentTurnPlayerId === state.player?.id ? 'your-turn' : 'waiting'}" id="turn-indicator">
      ${round?.currentTurnPlayerId === state.player?.id ? "It's your turn, partner!" : "Waitin' for the other player..."}
    </div>
    <div class="status-message ${state.guessError ? 'error' : ''}" id="status-msg">
      ${state.guessError || ''}
    </div>
    <div class="keyboard" id="keyboard"></div>
    <div class="actions-row">
      <button class="western-btn secondary" id="btn-leave-game">Leave Table</button>
    </div>
  `;

  setTimeout(() => {
    document.getElementById('scene-container').appendChild(renderHangmanSVG(round?.wrongAttempts || 0));
    renderWordDisplay();
    renderAttemptsBar();
    renderGuessedLetters();
    renderKeyboard();

    document.getElementById('btn-leave-game').onclick = () => {
      wsSend({ type: 'leave' });
      navigate('lobby');
      state.room = null;
    };
  }, 0);

  return container;
}

function renderWordDisplay() {
  const container = document.getElementById('word-display');
  if (!container) return;
  const round = state.room?.currentRound;
  if (!round) return;

  container.innerHTML = '';
  round.revealedWord.forEach((char, i) => {
    const slot = document.createElement('div');
    slot.className = 'letter-slot' + (char !== '_' ? ' revealed' : '');
    slot.textContent = char !== '_' ? char.toUpperCase() : '';
    container.appendChild(slot);
  });
}

function renderAttemptsBar() {
  const container = document.getElementById('attempts-bar');
  if (!container) return;
  const round = state.room?.currentRound;
  if (!round) return;

  container.innerHTML = '';
  for (let i = 0; i < round.maxWrongAttempts; i++) {
    const dot = document.createElement('div');
    dot.className = 'attempt-dot' + (i < round.wrongAttempts ? ' filled' : '');
    container.appendChild(dot);
  }
}

function renderGuessedLetters() {
  const container = document.getElementById('guessed-letters');
  if (!container) return;
  const round = state.room?.currentRound;
  if (!round || round.guessedLetters.length === 0) {
    container.innerHTML = '';
    return;
  }

  const wrong = round.guessedLetters.filter(l => !round.word.includes(l));
  const right = round.guessedLetters.filter(l => round.word.includes(l));

  container.innerHTML = `
    <span>Guessed: </span>
    <span class="wrong">${wrong.map(l => l.toUpperCase()).join(' ')}</span>
    ${right.length > 0 ? `<span style="margin-left:12px;color:#2e8b57;font-weight:700;">${right.map(l => l.toUpperCase()).join(' ')}</span>` : ''}
  `;
}

function renderKeyboard() {
  const container = document.getElementById('keyboard');
  if (!container) return;
  const round = state.room?.currentRound;
  const isMyTurn = round?.currentTurnPlayerId === state.player?.id;
  const guessed = round?.guessedLetters || [];

  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  container.innerHTML = '';

  letters.forEach(letter => {
    const btn = document.createElement('button');
    btn.className = 'key-btn';
    btn.textContent = letter;
    const lower = letter.toLowerCase();

    if (guessed.includes(lower)) {
      btn.disabled = true;
      if (round && round.word.includes(lower)) {
        btn.classList.add('correct');
      } else {
        btn.classList.add('wrong');
      }
    } else if (!isMyTurn || round?.isComplete) {
      btn.disabled = true;
    }

    btn.onclick = () => handleGuess(lower);
    container.appendChild(btn);
  });
}

function handleGuess(letter) {
  state.guessError = null;
  wsSend({ type: 'guess', letter });
}

/* ====== ROUND END ====== */
function renderRoundEnd() {
  const container = document.createElement('div');
  container.className = 'wanted-border round-end';

  const room = state.room;
  const round = room?.currentRound;
  const won = round?.isWon;

  container.innerHTML = `
    <h2 class="result-title ${won ? 'win' : 'loss'}">
      ${won ? 'You Survived!' : 'Hanged!'}
    </h2>
    <div class="reveal-word">
      The word was: <span class="word">${round?.word?.toUpperCase() || '???'}</span>
    </div>
    <div class="actions-row">
      <button class="western-btn primary" id="btn-rematch">Play Again</button>
      <button class="western-btn secondary" id="btn-leave-end">Back to Saloon</button>
    </div>
  `;

  setTimeout(() => {
    document.getElementById('btn-rematch').onclick = () => {
      wsSend({ type: 'rematch' });
    };
    document.getElementById('btn-leave-end').onclick = () => {
      wsSend({ type: 'leave' });
      navigate('lobby');
      state.room = null;
    };
  }, 0);

  return container;
}

/* ====== HANGMAN SVG ====== */
function renderHangmanSVG(wrong) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 300 350');
  svg.setAttribute('class', 'hangman-svg');

  // Background sky gradient
  const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
  defs.innerHTML = `
    <linearGradient id="skyGrad" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" style="stop-color:#87ceeb;stop-opacity:1" />
      <stop offset="100%" style="stop-color:#f4e4bc;stop-opacity:1" />
    </linearGradient>
    <linearGradient id="woodGrad" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" style="stop-color:#5c3a1e" />
      <stop offset="50%" style="stop-color:#8b5a2b" />
      <stop offset="100%" style="stop-color:#5c3a1e" />
    </linearGradient>
  `;
  svg.appendChild(defs);

  // Ground
  const ground = document.createElementNS('http://www.w3.org/2000/svg', 'ellipse');
  ground.setAttribute('cx', '150');
  ground.setAttribute('cy', '330');
  ground.setAttribute('rx', '140');
  ground.setAttribute('ry', '12');
  ground.setAttribute('fill', '#c2b280');
  svg.appendChild(ground);

  // Gallows posts (swaying slightly)
  const postGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  postGroup.setAttribute('class', 'creak');

  const base = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
  base.setAttribute('x', '30');
  base.setAttribute('y', '310');
  base.setAttribute('width', '60');
  base.setAttribute('height', '12');
  base.setAttribute('fill', 'url(#woodGrad)');
  postGroup.appendChild(base);

  const post = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
  post.setAttribute('x', '50');
  post.setAttribute('y', '60');
  post.setAttribute('width', '12');
  post.setAttribute('height', '255');
  post.setAttribute('fill', 'url(#woodGrad)');
  postGroup.appendChild(post);

  const beam = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
  beam.setAttribute('x', '50');
  beam.setAttribute('y', '60');
  beam.setAttribute('width', '150');
  beam.setAttribute('height', '12');
  beam.setAttribute('fill', 'url(#woodGrad)');
  postGroup.appendChild(beam);

  const rope = document.createElementNS('http://www.w3.org/2000/svg', 'line');
  rope.setAttribute('x1', '180');
  rope.setAttribute('y1', '72');
  rope.setAttribute('x2', '180');
  rope.setAttribute('y2', '100');
  rope.setAttribute('stroke', '#8b7355');
  rope.setAttribute('stroke-width', '3');
  rope.setAttribute('class', 'rope-sway');
  postGroup.appendChild(rope);

  // Sign
  const sign = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  sign.setAttribute('class', 'sway');
  sign.innerHTML = `
    <rect x="130" y="20" width="80" height="30" rx="4" fill="#f4e4bc" stroke="#5c3a1e" stroke-width="2"/>
    <text x="170" y="40" text-anchor="middle" font-family="Rye, serif" font-size="12" fill="#5c3a1e">HANGMAN</text>
  `;
  postGroup.appendChild(sign);

  svg.appendChild(postGroup);

  // Outlaw character (Dalton-style)
  const charGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  charGroup.setAttribute('class', 'rope-sway');

  if (wrong > 0) {
    // Head
    const head = document.createElementNS('http://www.w3.org/2000/svg', 'ellipse');
    head.setAttribute('cx', '180');
    head.setAttribute('cy', '115');
    head.setAttribute('rx', '14');
    head.setAttribute('ry', '16');
    head.setAttribute('fill', '#ffdbac');
    head.setAttribute('stroke', '#2b1810');
    head.setAttribute('stroke-width', '2');
    charGroup.appendChild(head);

    // Hat
    const hatBrim = document.createElementNS('http://www.w3.org/2000/svg', 'ellipse');
    hatBrim.setAttribute('cx', '180');
    hatBrim.setAttribute('cy', '102');
    hatBrim.setAttribute('rx', '20');
    hatBrim.setAttribute('ry', '5');
    hatBrim.setAttribute('fill', '#2b1810');
    charGroup.appendChild(hatBrim);

    const hatTop = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    hatTop.setAttribute('x', '170');
    hatTop.setAttribute('y', '92');
    hatTop.setAttribute('width', '20');
    hatTop.setAttribute('height', '12');
    hatTop.setAttribute('fill', '#2b1810');
    charGroup.appendChild(hatTop);

    // Eyes (masked)
    const mask = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    mask.setAttribute('x', '172');
    mask.setAttribute('y', '110');
    mask.setAttribute('width', '16');
    mask.setAttribute('height', '6');
    mask.setAttribute('fill', '#2b1810');
    charGroup.appendChild(mask);

    const eye1 = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    eye1.setAttribute('cx', '176');
    eye1.setAttribute('cy', '113');
    eye1.setAttribute('r', '1.5');
    eye1.setAttribute('fill', '#fff');
    charGroup.appendChild(eye1);

    const eye2 = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    eye2.setAttribute('cx', '184');
    eye2.setAttribute('cy', '113');
    eye2.setAttribute('r', '1.5');
    eye2.setAttribute('fill', '#fff');
    charGroup.appendChild(eye2);

    // Mouth
    const mouth = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    mouth.setAttribute('d', 'M 174 124 Q 180 128 186 124');
    mouth.setAttribute('stroke', '#2b1810');
    mouth.setAttribute('stroke-width', '1.5');
    mouth.setAttribute('fill', 'none');
    charGroup.appendChild(mouth);
  }

  if (wrong > 1) {
    // Body (prison stripes)
    const body = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    body.setAttribute('x', '168');
    body.setAttribute('y', '132');
    body.setAttribute('width', '24');
    body.setAttribute('height', '40');
    body.setAttribute('fill', '#ffdbac');
    body.setAttribute('stroke', '#2b1810');
    body.setAttribute('stroke-width', '2');
    charGroup.appendChild(body);

    // Stripes
    for (let i = 0; i < 4; i++) {
      const stripe = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      stripe.setAttribute('x', '168');
      stripe.setAttribute('y', 134 + i * 10);
      stripe.setAttribute('width', '24');
      stripe.setAttribute('height', '5');
      stripe.setAttribute('fill', '#daa520');
      charGroup.appendChild(stripe);
    }

    // Arms
    const armL = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    armL.setAttribute('x1', '168');
    armL.setAttribute('y1', '138');
    armL.setAttribute('x2', '152');
    armL.setAttribute('y2', '158');
    armL.setAttribute('stroke', '#2b1810');
    armL.setAttribute('stroke-width', '3');
    charGroup.appendChild(armL);

    const armR = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    armR.setAttribute('x1', '192');
    armR.setAttribute('y1', '138');
    armR.setAttribute('x2', '208');
    armR.setAttribute('y2', '158');
    armR.setAttribute('stroke', '#2b1810');
    armR.setAttribute('stroke-width', '3');
    charGroup.appendChild(armR);

    // Hands
    const handL = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    handL.setAttribute('cx', '150');
    handL.setAttribute('cy', '160');
    handL.setAttribute('r', '4');
    handL.setAttribute('fill', '#ffdbac');
    handL.setAttribute('stroke', '#2b1810');
    charGroup.appendChild(handL);

    const handR = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    handR.setAttribute('cx', '210');
    handR.setAttribute('cy', '160');
    handR.setAttribute('r', '4');
    handR.setAttribute('fill', '#ffdbac');
    handR.setAttribute('stroke', '#2b1810');
    charGroup.appendChild(handR);
  }

  if (wrong > 2) {
    // Legs
    const legL = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    legL.setAttribute('x1', '174');
    legL.setAttribute('y1', '172');
    legL.setAttribute('x2', '164');
    legL.setAttribute('y2', '200');
    legL.setAttribute('stroke', '#2b1810');
    legL.setAttribute('stroke-width', '3');
    charGroup.appendChild(legL);

    const legR = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    legR.setAttribute('x1', '186');
    legR.setAttribute('y1', '172');
    legR.setAttribute('x2', '196');
    legR.setAttribute('y2', '200');
    legR.setAttribute('stroke', '#2b1810');
    legR.setAttribute('stroke-width', '3');
    charGroup.appendChild(legR);

    // Boots
    const bootL = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    bootL.setAttribute('x', '158');
    bootL.setAttribute('y', '198');
    bootL.setAttribute('width', '10');
    bootL.setAttribute('height', '8');
    bootL.setAttribute('fill', '#2b1810');
    charGroup.appendChild(bootL);

    const bootR = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    bootR.setAttribute('x', '192');
    bootR.setAttribute('y', '198');
    bootR.setAttribute('width', '10');
    bootR.setAttribute('height', '8');
    bootR.setAttribute('fill', '#2b1810');
    charGroup.appendChild(bootR);
  }

  if (wrong > 3) {
    // Noose tightens (draw extra rope)
    const noose = document.createElementNS('http://www.w3.org/2000/svg', 'ellipse');
    noose.setAttribute('cx', '180');
    noose.setAttribute('cy', '130');
    noose.setAttribute('rx', '8');
    noose.setAttribute('ry', '4');
    noose.setAttribute('stroke', '#8b7355');
    noose.setAttribute('stroke-width', '2');
    noose.setAttribute('fill', 'none');
    charGroup.appendChild(noose);
  }

  if (wrong > 4) {
    // Dust particles around feet
    for (let i = 0; i < 5; i++) {
      const dust = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      dust.setAttribute('cx', 160 + i * 10);
      dust.setAttribute('cy', 210 + Math.random() * 10);
      dust.setAttribute('r', 1 + Math.random() * 2);
      dust.setAttribute('fill', '#c2b280');
      dust.setAttribute('opacity', '0.6');
      charGroup.appendChild(dust);
    }
  }

  if (wrong > 5) {
    // X eyes (defeated)
    const x1 = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    x1.setAttribute('x', '174');
    x1.setAttribute('y', '116');
    x1.setAttribute('font-size', '10');
    x1.setAttribute('fill', '#2b1810');
    x1.textContent = 'X';
    charGroup.appendChild(x1);

    const x2 = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    x2.setAttribute('x', '182');
    x2.setAttribute('y', '116');
    x2.setAttribute('font-size', '10');
    x2.setAttribute('fill', '#2b1810');
    x2.textContent = 'X';
    charGroup.appendChild(x2);

    // Tongue
    const tongue = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    tongue.setAttribute('d', 'M 178 126 Q 180 132 182 126');
    tongue.setAttribute('stroke', '#d2691e');
    tongue.setAttribute('stroke-width', '2');
    tongue.setAttribute('fill', 'none');
    charGroup.appendChild(tongue);
  }

  svg.appendChild(charGroup);

  // Floating dust particles
  for (let i = 0; i < 6; i++) {
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    p.setAttribute('cx', 40 + Math.random() * 220);
    p.setAttribute('cy', 60 + Math.random() * 200);
    p.setAttribute('r', 1.5);
    p.setAttribute('fill', '#c2b280');
    p.setAttribute('opacity', '0.4');
    p.style.animation = `dustFloat ${4 + Math.random() * 4}s linear infinite`;
    p.style.animationDelay = `${Math.random() * 5}s`;
    svg.appendChild(p);
  }

  return svg;
}

/* ====== DUST OVERLAY ====== */
function createDustOverlay() {
  const overlay = document.createElement('div');
  overlay.className = 'dust-overlay';
  for (let i = 0; i < 12; i++) {
    const p = document.createElement('div');
    p.className = 'dust-particle';
    p.style.left = Math.random() * 100 + '%';
    p.style.top = (60 + Math.random() * 40) + '%';
    p.style.animationDelay = Math.random() * 5 + 's';
    p.style.animationDuration = (4 + Math.random() * 4) + 's';
    overlay.appendChild(p);
  }
  return overlay;
}

/* ====== JOIN HANDLERS ====== */
async function handleJoinRoom(roomId) {
  const name = prompt('Your name:', 'Deputy') || 'Deputy';
  try {
    const data = await apiPost(`/api/rooms/${roomId}/join`, { playerName: name });
    state.player = data.player;
    state.room = data.room;
    connectWs(data.room.id, data.player.id);
    if (data.room.status === 'playing') {
      navigate('playing');
    } else {
      navigate('waiting');
    }
  } catch (e) {
    alert(e.message);
  }
}

async function handleJoinByCode() {
  const code = document.getElementById('join-code')?.value.trim().toUpperCase();
  if (!code) {
    alert('Please enter a room code');
    return;
  }
  const name = prompt('Your name:', 'Deputy') || 'Deputy';
  try {
    const data = await apiPost('/api/rooms/join-by-code', { code, playerName: name });
    state.player = data.player;
    state.room = data.room;
    connectWs(data.room.id, data.player.id);
    if (data.room.status === 'playing') {
      navigate('playing');
    } else {
      navigate('waiting');
    }
  } catch (e) {
    alert(e.message);
  }
}

async function handleJoinRandom() {
  const name = prompt('Your name:', 'Deputy') || 'Deputy';
  try {
    const data = await apiPost('/api/rooms/join-random', { playerName: name });
    state.player = data.player;
    state.room = data.room;
    connectWs(data.room.id, data.player.id);
    if (data.room.status === 'playing') {
      navigate('playing');
    } else {
      navigate('waiting');
    }
  } catch (e) {
    alert(e.message);
  }
}

/* ====== INIT ====== */
async function init() {
  // Check for room param in URL
  const params = new URLSearchParams(window.location.search);
  const roomId = params.get('room');

  if (roomId) {
    const name = prompt('Your name:', 'Deputy') || 'Deputy';
    try {
      const data = await apiPost(`/api/rooms/${roomId}/join`, { playerName: name });
      state.player = data.player;
      state.room = data.room;
      connectWs(data.room.id, data.player.id);
      if (data.room.status === 'playing') {
        navigate('playing');
      } else {
        navigate('waiting');
      }
      return;
    } catch (e) {
      alert(e.message);
    }
  }

  navigate('lobby');
}

// Keyboard support
document.addEventListener('keydown', (e) => {
  if (state.view !== 'playing') return;
  const letter = e.key.toLowerCase();
  if (/^[a-z]$/.test(letter)) {
    handleGuess(letter);
  }
});

init();
