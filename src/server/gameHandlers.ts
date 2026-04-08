import { Server, Socket } from 'socket.io';
import {
  ClientToServerEvents,
  ServerToClientEvents,
  Room,
  Visibility,
  Language,
  LobbyRoom,
  MAX_PLAYERS_PER_ROOM,
  MAX_WRONG_GUESSES,
} from '../shared/models';
import { RoomManager } from './roomManager';
import { WordService } from './wordService';

type TypedSocket = Socket<ClientToServerEvents, ServerToClientEvents>;
type TypedServer = Server<ClientToServerEvents, ServerToClientEvents>;

const roomManager = new RoomManager();
const wordService = new WordService();

export function registerGameHandlers(io: TypedServer, socket: TypedSocket): void {
  // Lobby subscription
  socket.on('lobby:subscribe', () => {
    socket.join('lobby');
    const rooms = roomManager.getLobbyRooms();
    socket.emit('lobby:update', rooms);
  });

  socket.on('lobby:unsubscribe', () => {
    socket.leave('lobby');
  });

  // Room creation
  socket.on('room:create', (options) => {
    const room = roomManager.createRoom(
      socket.id,
      options.visibility,
      options.language
    );
    socket.join(room.id);
    socket.emit('room:joined', room);

    // Notify lobby of new public room
    if (room.visibility === 'public') {
      broadcastLobbyUpdate(io);
    }
  });

  // Join room by ID
  socket.on('room:join', (roomId) => {
    const result = roomManager.joinRoom(socket.id, roomId);
    if (!result) {
      socket.emit('room:unavailable', 'Room is not available for joining');
      return;
    }
    socket.join(roomId);
    socket.emit('room:joined', result);

    // Notify all players in the room
    io.to(roomId).emit('room:state', result);

    // Update lobby if room is now full or started
    broadcastLobbyUpdate(io);

    // Auto-start game when two players are present
    if (result.players.length === MAX_PLAYERS_PER_ROOM && result.status === 'waiting') {
      startRound(io, roomId);
    }
  });

  // Join random room
  socket.on('room:joinRandom', () => {
    const result = roomManager.joinRandomRoom(socket.id);
    if (!result) {
      socket.emit('room:unavailable', 'No public rooms available right now. Try creating one!');
      return;
    }
    socket.join(result.id);
    socket.emit('room:joined', result);
    io.to(result.id).emit('room:state', result);
    broadcastLobbyUpdate(io);

    // Auto-start if now full
    if (result.players.length === MAX_PLAYERS_PER_ROOM && result.status === 'waiting') {
      startRound(io, result.id);
    }
  });

  // Leave room
  socket.on('room:leave', () => {
    const roomId = roomManager.getPlayerRoom(socket.id);
    if (!roomId) return;

    const room = roomManager.leaveRoom(socket.id);
    if (room) {
      socket.leave(roomId);
      socket.emit('room:left');
      io.to(roomId).emit('room:state', room);
      broadcastLobbyUpdate(io);
    }
  });

  // Guess
  socket.on('guess:submit', (letter) => {
    const roomId = roomManager.getPlayerRoom(socket.id);
    if (!roomId) {
      socket.emit('guess:rejected', 'You are not in a room');
      return;
    }

    const room = roomManager.getRoom(roomId);
    if (!room || !room.round) {
      socket.emit('guess:rejected', 'No active round');
      return;
    }

    // Check turn
    if (room.round.activePlayerId !== socket.id) {
      socket.emit('guess:rejected', "It's not your turn");
      return;
    }

    // Check duplicate
    const upperLetter = letter.toUpperCase();
    if (room.round.guessedLetters.includes(upperLetter)) {
      socket.emit('guess:rejected', 'Letter already guessed');
      return;
    }

    // Process guess
    const correct = room.round.word.toUpperCase().includes(upperLetter);
    room.round.guessedLetters.push(upperLetter);

    if (correct) {
      // Reveal letters
      const word = room.round.word.toUpperCase();
      for (let i = 0; i < word.length; i++) {
        if (word[i] === upperLetter) {
          room.round.revealed.push(i);
        }
      }

      // Check win
      const allRevealed = room.round.revealed.length === word.length;
      if (allRevealed) {
        room.round.result = 'win';
        room.status = 'finished';
        io.to(roomId).emit('guess:result', { correct, letter: upperLetter, round: room.round });
        io.to(roomId).emit('round:end', { result: 'win', word: room.round.word, round: room.round });
        io.to(roomId).emit('room:state', room);
        broadcastLobbyUpdate(io);
        return;
      }

      // Pass turn to other player
      const otherPlayerId = room.players.find(p => p.id !== socket.id)?.id ?? null;
      room.round.activePlayerId = otherPlayerId;
    } else {
      room.round.wrongGuesses.push(upperLetter);

      // Check loss
      if (room.round.wrongGuesses.length >= MAX_WRONG_GUESSES) {
        room.round.result = 'loss';
        room.status = 'finished';
        io.to(roomId).emit('guess:result', { correct, letter: upperLetter, round: room.round });
        io.to(roomId).emit('round:end', { result: 'loss', word: room.round.word, round: room.round });
        io.to(roomId).emit('room:state', room);
        broadcastLobbyUpdate(io);
        return;
      }

      // Pass turn to other player
      const otherPlayerId = room.players.find(p => p.id !== socket.id)?.id ?? null;
      room.round.activePlayerId = otherPlayerId;
    }

    io.to(roomId).emit('guess:result', { correct, letter: upperLetter, round: room.round });
    io.to(roomId).emit('room:state', room);
  });

  // Rematch
  socket.on('round:rematch', () => {
    const roomId = roomManager.getPlayerRoom(socket.id);
    if (!roomId) return;

    const room = roomManager.getRoom(roomId);
    if (!room || room.status !== 'finished') return;

    // Only start if both players are still present
    if (room.players.length < MAX_PLAYERS_PER_ROOM) return;

    startRound(io, roomId);
  });

  // Handle disconnect
  socket.on('disconnect', () => {
    console.log(`Player disconnected: ${socket.id}`);
    const roomId = roomManager.getPlayerRoom(socket.id);
    if (roomId) {
      const room = roomManager.removePlayer(socket.id);
      if (room) {
        io.to(roomId).emit('room:state', room);
        broadcastLobbyUpdate(io);
      }
    }
  });
}

function startRound(io: TypedServer, roomId: string): void {
  const room = roomManager.getRoom(roomId);
  if (!room) return;

  const word = wordService.getRandomWord(room.language);
  if (!word) return;

  room.status = 'playing';
  room.round = {
    word,
    revealed: [],
    guessedLetters: [],
    wrongGuesses: [],
    maxWrong: MAX_WRONG_GUESSES,
    result: null,
    activePlayerId: room.players[0]?.id ?? null,
  };

  io.to(roomId).emit('room:state', room);
  broadcastLobbyUpdate(io);
}

function broadcastLobbyUpdate(io: TypedServer): void {
  const rooms = roomManager.getLobbyRooms();
  io.to('lobby').emit('lobby:update', rooms);
}
