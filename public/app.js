// app.js - Client-Side Saloon Handler

// Client state
let myPlayerId = sessionStorage.getItem('playerId') || null;
let myRoomId = sessionStorage.getItem('roomId') || null;
let sseSource = null;
let lobbyInterval = null;

// DOM Elements
const screenLobby = document.getElementById('screen-lobby');
const screenDirectJoin = document.getElementById('screen-direct-join');
const screenGame = document.getElementById('screen-game');

const createForm = document.getElementById('create-room-form');
const directJoinForm = document.getElementById('direct-join-form');
const btnJoinRandom = document.getElementById('btn-join-random');
const btnRefreshLobby = document.getElementById('btn-refresh-lobby');
const lobbyRoomsList = document.getElementById('lobby-rooms-list');

const labelTableCode = document.getElementById('label-table-code');
const labelTableLang = document.getElementById('label-table-lang');
const labelTableVis = document.getElementById('label-table-vis');
const labelTurnMessage = document.getElementById('label-turn-message');

const panelWaitingRoom = document.getElementById('panel-waiting-room');
const panelActiveGame = document.getElementById('panel-active-game');
const panelRoundEnd = document.getElementById('panel-round-end');
const panelActivePlayers = document.getElementById('panel-active-players');

const inputShareUrl = document.getElementById('input-share-url');
const btnCopyLink = document.getElementById('btn-copy-link');
const listTablePlayers = document.getElementById('list-table-players');
const listGamePlayers = document.getElementById('list-game-players');

const boardPuzzleDisplay = document.getElementById('board-puzzle-display');
const keyboardGrid = document.getElementById('keyboard-grid');

const labelGameOutcome = document.getElementById('label-game-outcome');
const labelGameWordReveal = document.getElementById('label-game-word-reveal');
const btnTriggerRematch = document.getElementById('btn-trigger-rematch');
const btnLeaveTable = document.getElementById('btn-leave-table');

// Initialize App
window.addEventListener('DOMContentLoaded', () => {
  setupEventListeners();
  checkUrlRouting();
});

// ROUTING BY URL HASH (for direct links like: http://localhost:3000/#room/ABCDEF)
function checkUrlRouting() {
  const hash = window.location.hash;
  if (hash && hash.startsWith('#room/')) {
    const roomIdFromHash = hash.replace('#room/', '').trim().toUpperCase();
    if (roomIdFromHash) {
      showDirectJoinView(roomIdFromHash);
      return;
    }
  }

  // Otherwise, default to showing the lobby
  if (myRoomId && myPlayerId) {
    // Reconnect to active session if exists
    showGameView(myRoomId);
  } else {
    showLobbyView();
  }
}

function showLobbyView() {
  stopGameSync();
  
  myRoomId = null;
  myPlayerId = null;
  sessionStorage.removeItem('roomId');
  sessionStorage.removeItem('playerId');

  screenLobby.classList.remove('hidden');
  screenDirectJoin.classList.add('hidden');
  screenGame.classList.add('hidden');

  refreshLobby();
  // Poll lobby every 5 seconds
  lobbyInterval = setInterval(refreshLobby, 5000);
}

function showDirectJoinView(roomId) {
  stopGameSync();
  clearInterval(lobbyInterval);

  myRoomId = roomId;
  sessionStorage.setItem('roomId', roomId);

  screenLobby.classList.add('hidden');
  screenDirectJoin.classList.remove('hidden');
  screenGame.classList.add('hidden');
}

function showGameView(roomId) {
  clearInterval(lobbyInterval);

  myRoomId = roomId;
  sessionStorage.setItem('roomId', roomId);

  screenLobby.classList.add('hidden');
  screenDirectJoin.classList.add('hidden');
  screenGame.classList.remove('hidden');

  startGameSync(roomId);
}

// EVENT LISTENERS
function setupEventListeners() {
  // Create Room Form
  createForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const hostName = document.getElementById('input-host-name').value.trim();
    const language = document.querySelector('input[name="room-language"]:checked').value;
    const visibility = document.querySelector('input[name="room-visibility"]:checked').value;

    try {
      const res = await fetch('/api/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hostName, language, visibility })
      });
      const data = await res.json();
      if (res.status === 201) {
        myPlayerId = data.playerId;
        sessionStorage.setItem('playerId', myPlayerId);
        showGameView(data.roomId);
        showToast('Table set up! Welcome to the saloon.');
      } else {
        showToast(data.error || 'Failed to create table.');
      }
    } catch (err) {
      showToast('Error connecting to the saloon.');
    }
  });

  // Direct Join Invite Form
  directJoinForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const playerName = document.getElementById('input-guest-name').value.trim();
    if (!myRoomId) return;

    try {
      const res = await fetch(`/api/rooms/${myRoomId}/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerName })
      });
      const data = await res.json();
      if (res.status === 200) {
        myPlayerId = data.playerId;
        sessionStorage.setItem('playerId', myPlayerId);
        showGameView(myRoomId);
        showToast('You have joined the table!');
      } else {
        showToast(data.error || 'Failed to join table.');
      }
    } catch (err) {
      showToast('Error connecting to the saloon.');
    }
  });

  btnCancelDirectJoin = document.getElementById('btn-cancel-direct-join');
  btnCancelDirectJoin.addEventListener('click', () => {
    window.location.hash = '';
    showLobbyView();
  });

  // Join Random Button
  btnJoinRandom.addEventListener('click', async () => {
    const playerName = prompt('Enter your name to join a random table:');
    if (!playerName || playerName.trim() === '') return;

    try {
      const res = await fetch('/api/rooms/join-random', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerName })
      });
      const data = await res.json();
      if (res.status === 200) {
        myPlayerId = data.playerId;
        sessionStorage.setItem('playerId', myPlayerId);
        showGameView(data.roomId);
        showToast('Joined a random table!');
      } else {
        showToast(data.error || 'No tables currently available.');
      }
    } catch (err) {
      showToast('Error connecting to the saloon.');
    }
  });

  // Refresh Lobby Button
  btnRefreshLobby.addEventListener('click', () => {
    refreshLobby();
  });

  // Copy Direct Link Button
  btnCopyLink.addEventListener('click', () => {
    inputShareUrl.select();
    document.execCommand('copy');
    showToast('Invite link copied to clipboard!');
  });

  // Trigger Rematch Button
  btnTriggerRematch.addEventListener('click', async () => {
    if (!myRoomId) return;
    try {
      const res = await fetch(`/api/rooms/${myRoomId}/rematch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      if (res.status !== 200) {
        const data = await res.json();
        showToast(data.error || 'Failed to start rematch.');
      }
    } catch (err) {
      showToast('Error starting rematch.');
    }
  });

  // Leave Table Button
  btnLeaveTable.addEventListener('click', () => {
    window.location.hash = '';
    showLobbyView();
  });
}

// LOBBY DATA RETRIEVAL
async function refreshLobby() {
  try {
    const res = await fetch('/api/rooms');
    const rooms = await res.json();

    if (rooms.length === 0) {
      lobbyRoomsList.innerHTML = `
        <div class="no-rooms-message">
          <p>The saloon is quiet... No active tables right now.</p>
          <p class="sub-text">Create one above to start a game!</p>
        </div>
      `;
      return;
    }

    lobbyRoomsList.innerHTML = '';
    rooms.forEach(room => {
      const card = document.createElement('div');
      card.className = 'room-card';
      
      const hostName = room.players[0] ? room.players[0].name : 'Unknown Host';
      
      card.innerHTML = `
        <div class="room-card-info">
          <h4 class="room-card-title">Table hosted by ${escapeHTML(hostName)}</h4>
          <div class="room-badges">
            <span class="badge badge-${room.language}">${room.language === 'nl' ? 'Nederlands' : 'English'}</span>
            <span class="badge badge-waiting">Waiting</span>
          </div>
        </div>
        <button class="btn btn-secondary" onclick="joinSpecificRoom('${room.id}')">JOIN</button>
      `;
      lobbyRoomsList.appendChild(card);
    });
  } catch (err) {
    console.error('Error refreshing lobby:', err);
  }
}

// Global scope function called by room card click
window.joinSpecificRoom = (roomId) => {
  const playerName = prompt('Enter your name to join this table:');
  if (!playerName || playerName.trim() === '') return;

  myRoomId = roomId;
  sessionStorage.setItem('roomId', roomId);

  fetch(`/api/rooms/${roomId}/join`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ playerName })
  })
  .then(res => res.json().then(data => ({ status: res.status, data })))
  .then(({ status, data }) => {
    if (status === 200) {
      myPlayerId = data.playerId;
      sessionStorage.setItem('playerId', myPlayerId);
      showGameView(roomId);
      showToast('Welcome to the table!');
    } else {
      showToast(data.error || 'Failed to join room.');
    }
  })
  .catch(() => showToast('Error joining the table.'));
};

// REAL-TIME SYNCHRONIZATION (SSE)
function startGameSync(roomId) {
  stopGameSync();

  // Construct direct link for sharing
  const directUrl = `${window.location.origin}/#room/${roomId}`;
  inputShareUrl.value = directUrl;

  // Establish SSE stream
  sseSource = new EventSource(`/api/rooms/${roomId}/events`);

  sseSource.onmessage = (event) => {
    const roomState = JSON.parse(event.data);
    renderGameRoom(roomState);
  };

  sseSource.onerror = (err) => {
    console.error('SSE Error:', err);
    // If room is not found, or server disconnected, handle gracefully
    showToast('Disconnected from table. Returning to lobby...');
    setTimeout(showLobbyView, 3000);
  };
}

function stopGameSync() {
  if (sseSource) {
    sseSource.close();
    sseSource = null;
  }
}

// GAME ROOM RENDERING ENGINE
function renderGameRoom(room) {
  // Update header labels
  labelTableCode.textContent = `Table: ${room.id}`;
  labelTableLang.textContent = `Language: ${room.language.toUpperCase()}`;
  labelTableVis.textContent = room.visibility.toUpperCase();

  // Hide/Show correct sub-panels based on room status
  if (room.status === 'waiting') {
    panelWaitingRoom.classList.remove('hidden');
    panelActiveGame.classList.add('hidden');
    panelRoundEnd.classList.add('hidden');
    panelActivePlayers.classList.add('hidden');

    renderWaitingRoomPlayers(room.players);
  } else if (room.status === 'playing') {
    panelWaitingRoom.classList.add('hidden');
    panelActiveGame.classList.remove('hidden');
    panelRoundEnd.classList.add('hidden');
    panelActivePlayers.classList.remove('hidden');

    renderActiveGame(room);
  } else if (room.status === 'finished') {
    panelWaitingRoom.classList.add('hidden');
    panelActiveGame.classList.add('hidden');
    panelRoundEnd.classList.remove('hidden');
    panelActivePlayers.classList.remove('hidden');

    renderRoundEnd(room);
  }

  // Draw Outlaw based on wrongAttempts
  renderOutlawGraphic(room.round ? room.round.wrongAttempts : 0);
}

function renderWaitingRoomPlayers(players) {
  listTablePlayers.innerHTML = '';
  players.forEach(p => {
    const li = document.createElement('li');
    li.className = 'player-badge';
    li.innerHTML = `👤 <span>${escapeHTML(p.name)}</span> <span class="role-tag">${p.role}</span>`;
    listTablePlayers.appendChild(li);
  });
}

function renderActiveGame(room) {
  const round = room.round;
  const isMyTurn = round.activePlayerId === myPlayerId;
  const activePlayerName = room.players.find(p => p.id === round.activePlayerId)?.name || 'Someone';

  // Update Turn Headline
  if (isMyTurn) {
    labelTurnMessage.textContent = 'YOUR TURN!';
    labelTurnMessage.parentElement.classList.add('animate-pulse');
  } else {
    labelTurnMessage.textContent = `${activePlayerName}'s Turn`;
    labelTurnMessage.parentElement.classList.remove('animate-pulse');
  }

  // Update Players Sidebar
  listGamePlayers.innerHTML = '';
  room.players.forEach(p => {
    const li = document.createElement('li');
    li.className = 'player-badge';
    if (p.id === round.activePlayerId) {
      li.classList.add('active-turn');
    }
    li.innerHTML = `👤 <span>${escapeHTML(p.name)}</span> <span class="role-tag">${p.role}</span> ${p.id === myPlayerId ? '(You)' : ''}`;
    listGamePlayers.appendChild(li);
  });

  // Render Puzzle Letters
  boardPuzzleDisplay.innerHTML = '';
  round.puzzle.forEach(char => {
    const div = document.createElement('div');
    div.className = 'puzzle-letter-blank';
    if (char !== '_') {
      div.classList.add('revealed');
      div.textContent = char;
    } else {
      div.textContent = '';
    }
    boardPuzzleDisplay.appendChild(div);
  });

  // Render Clickable Keyboard
  keyboardGrid.innerHTML = '';
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  alphabet.forEach(letter => {
    const btn = document.createElement('button');
    btn.className = 'key-btn';
    btn.textContent = letter;

    const isGuessed = round.guessedLetters.includes(letter);
    if (isGuessed) {
      btn.disabled = true;
      // Highlight green if letter was correct, otherwise red
      // (Since we can check if secret word contains it. But wait! Secret word is not in client room state.
      // However, we can check if letter is revealed in the puzzle, OR we can check if the guess was correct
      // by inspecting if the letter exists in the final guessed letters but is not wrong.
      // Actually, a letter is correct if it is revealed in the puzzle!)
      const isCorrect = round.puzzle.includes(letter);
      btn.classList.add(isCorrect ? 'correct' : 'incorrect');
    }

    // Disable keys if it is not my turn
    if (!isMyTurn) {
      btn.disabled = true;
    }

    btn.addEventListener('click', () => {
      submitLetterGuess(letter);
    });

    keyboardGrid.appendChild(btn);
  });
}

function renderRoundEnd(room) {
  const round = room.round;
  
  // Show sidebar players list
  listGamePlayers.innerHTML = '';
  room.players.forEach(p => {
    const li = document.createElement('li');
    li.className = 'player-badge';
    li.innerHTML = `👤 <span>${escapeHTML(p.name)}</span> <span class="role-tag">${p.role}</span> ${p.id === myPlayerId ? '(You)' : ''}`;
    listGamePlayers.appendChild(li);
  });

  if (round.outcome === 'won') {
    labelGameOutcome.textContent = 'OUTLAW CAPTURED!';
    labelGameOutcome.className = 'result-banner win';
  } else {
    labelGameOutcome.textContent = 'OUTLAW ESCAPED!';
    labelGameOutcome.className = 'result-banner lose';
  }

  // Note: we can't reveal the exact secret word from round.word since it was hidden from state.
  // Wait! In server.js, we can write the word reveal into the final state when the round is won or lost!
  // Let's check: did we expose the secret word on round end?
  // Ah! In server.js /src/models.js, Round.toPublicJSON() returns:
  // `{ guessedLetters, wrongAttempts, maxWrongAttempts, activePlayerId, puzzle, outcome }`
  // It does NOT return `word` even on round end!
  // Oh! We can easily update `Round.toPublicJSON()` inside `src/models.js` to expose the secret word
  // ONLY if the outcome is `'won'` or `'lost'`! That is extremely clever, keeps it secure during play,
  // but reveals it beautifully when the game is over!
  // Let's check. Yes, let's look at what is shown to the user on round end:
  // `labelGameWordReveal.innerHTML = ...`
  // If we expose `this.word` when outcome is not playing, the client can display it!
  // Let's implement this beautiful state refinement!
}

// SUBMIT GUESS
async function submitLetterGuess(letter) {
  if (!myRoomId || !myPlayerId) return;

  try {
    const res = await fetch(`/api/rooms/${myRoomId}/guess`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerId: myPlayerId, letter })
    });
    
    if (res.status !== 200) {
      const data = await res.json();
      showToast(data.error || 'Failed to submit guess.');
    }
  } catch (err) {
    showToast('Error sending guess.');
  }
}

// PROGRESSIVE OUTLAW GRAPHICS ENGINE
function renderOutlawGraphic(wrongAttempts) {
  const parts = [
    'outlaw-head',
    'outlaw-torso',
    'outlaw-left-arm',
    'outlaw-right-arm',
    'outlaw-left-leg',
    'outlaw-right-leg'
  ];

  parts.forEach((partId, idx) => {
    const el = document.getElementById(partId);
    if (el) {
      if (idx < wrongAttempts) {
        el.classList.remove('hidden');
      } else {
        el.classList.add('hidden');
      }
    }
  });
}

// UTILITY HELPERS
function showToast(message) {
  const toast = document.getElementById('toast-notification');
  toast.textContent = message;
  toast.classList.remove('hidden');
  
  // Clear after 3 seconds
  if (window.toastTimeout) clearTimeout(window.toastTimeout);
  window.toastTimeout = setTimeout(() => {
    toast.classList.add('hidden');
  }, 3000);
}

function escapeHTML(str) {
  return str.replace(/[&<>'"]/g, 
    tag => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[tag] || tag)
  );
}
