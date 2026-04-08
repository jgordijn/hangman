import { io, Socket } from 'socket.io-client';
import {
  ServerToClientEvents,
  ClientToServerEvents,
  Room,
  LobbyRoom,
} from '../../shared/models';
import { renderLobby } from './pages/lobby';
import { renderWaitingRoom } from './pages/waitingRoom';
import { renderGameRoom } from './pages/gameRoom';
import { renderFinishedRoom } from './pages/finishedRoom';
import { renderCreateRoom } from './pages/createRoom';
import './styles/main.css';

type TypedSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

const socket: TypedSocket = io();
let currentRoom: Room | null = null;
let lobbyRooms: LobbyRoom[] = [];
let showCreateRoom = false;

const app = document.getElementById('app')!;

// Socket event handlers
socket.on('lobby:update', (rooms: LobbyRoom[]) => {
  lobbyRooms = rooms;
  if (!currentRoom && !showCreateRoom) {
    renderCurrentView();
  }
});

socket.on('room:joined', (room: Room) => {
  currentRoom = room;
  showCreateRoom = false;
  renderCurrentView();
});

socket.on('room:state', (room: Room) => {
  currentRoom = room;
  showCreateRoom = false;
  renderCurrentView();
});

socket.on('room:left', () => {
  currentRoom = null;
  renderCurrentView();
});

socket.on('room:unavailable', (message: string) => {
  alert(message);
});

socket.on('guess:result', () => {
  // State update comes via room:state
});

socket.on('guess:rejected', (reason: string) => {
  alert(reason);
});

socket.on('round:end', () => {
  // State update comes via room:state
});

socket.on('error', (message: string) => {
  console.error('Socket error:', message);
});

function renderCurrentView() {
  if (showCreateRoom) {
    renderCreateRoom(app, socket, () => {
      showCreateRoom = false;
      renderCurrentView();
    });
  } else if (!currentRoom) {
    renderLobby(app, lobbyRooms, socket, () => {
      showCreateRoom = true;
      renderCreateRoom(app, socket, () => {
        showCreateRoom = false;
        renderCurrentView();
      });
    });
  } else if (currentRoom.status === 'waiting') {
    renderWaitingRoom(app, currentRoom, socket);
  } else if (currentRoom.status === 'playing') {
    renderGameRoom(app, currentRoom, socket);
  } else if (currentRoom.status === 'finished') {
    renderFinishedRoom(app, currentRoom, socket);
  }
}

// Handle hash-based routing for direct room links
function handleRoute() {
  const hash = window.location.hash;
  const roomMatch = hash.match(/^#\/room\/(.+)$/);
  if (roomMatch) {
    const roomId = roomMatch[1];
    socket.emit('room:join', roomId);
  }
}

socket.on('connect', () => {
  console.log('Connected to server');
  handleRoute();
  renderCurrentView();
});

window.addEventListener('hashchange', handleRoute);

// Subscribe to lobby updates
socket.emit('lobby:subscribe');

export { socket, currentRoom, lobbyRooms };
