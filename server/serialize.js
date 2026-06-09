import { maskWord } from '../shared/models.js';

export function serializeRoom(room) {
  return {
    id: room.id,
    visibility: room.visibility,
    language: room.language,
    status: room.status,
    players: room.players.map((p) => ({
      id: p.id,
      name: p.name,
      connected: p.connected,
    })),
    activePlayerId: room.activePlayerId,
    round: room.round
      ? {
          maskedWord: maskWord(room.round.word, room.round.guessedLetters),
          guessedLetters: room.round.guessedLetters,
          wrongGuesses: room.round.wrongGuesses,
          outcome: room.round.outcome,
          word: room.round.outcome ? room.round.word : null,
        }
      : null,
  };
}
