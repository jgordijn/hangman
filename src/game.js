const { RoomStatus, GameConfig } = require('./models');
const { getRandomWord } = require('./words');

function createRound(language) {
  const word = getRandomWord(language);
  const maxWrong = GameConfig.MAX_WRONG_ATTEMPTS;

  return {
    word,
    guessedLetters: [],
    wrongAttempts: 0,
    maxWrongAttempts: maxWrong,
    isComplete: false,
    isWon: false,
    revealedWord: '_'.repeat(word.length).split(''),
    currentTurnPlayerId: null,
  };
}

function startRound(room) {
  const round = createRound(room.language);
  room.currentRound = round;
  room.status = RoomStatus.PLAYING;

  if (room.players.length > 0) {
    round.currentTurnPlayerId = room.players[0].id;
  }

  return round;
}

function getRevealedWord(round) {
  return round.word
    .split('')
    .map(letter => (round.guessedLetters.includes(letter) ? letter : '_'));
}

function isValidGuess(round, letter, playerId) {
  if (!round || round.isComplete) {
    return { valid: false, reason: 'Round is not active' };
  }
  if (!letter || typeof letter !== 'string') {
    return { valid: false, reason: 'Invalid guess' };
  }
  const normalized = letter.toLowerCase().trim();
  if (normalized.length !== 1 || !/[a-z]/.test(normalized)) {
    return { valid: false, reason: 'Please guess a single letter' };
  }
  if (round.guessedLetters.includes(normalized)) {
    return { valid: false, reason: 'Letter already guessed' };
  }
  if (round.currentTurnPlayerId && round.currentTurnPlayerId !== playerId) {
    return { valid: false, reason: 'Not your turn' };
  }
  return { valid: true, letter: normalized };
}

function processGuess(room, playerId, letter) {
  const round = room.currentRound;
  const validation = isValidGuess(round, letter, playerId);
  if (!validation.valid) {
    return { success: false, error: validation.reason, round };
  }

  const normalized = validation.letter;
  round.guessedLetters.push(normalized);

  const isCorrect = round.word.includes(normalized);
  if (!isCorrect) {
    round.wrongAttempts += 1;
  }

  const revealed = getRevealedWord(round);
  round.revealedWord = revealed;

  const isWon = !revealed.includes('_');
  const isLost = round.wrongAttempts >= round.maxWrongAttempts;

  if (isWon || isLost) {
    round.isComplete = true;
    round.isWon = isWon;
    room.status = RoomStatus.FINISHED;
  } else {
    const currentIdx = room.players.findIndex(p => p.id === round.currentTurnPlayerId);
    const nextIdx = (currentIdx + 1) % room.players.length;
    round.currentTurnPlayerId = room.players[nextIdx]?.id || null;
  }

  return {
    success: true,
    isCorrect,
    isWon,
    isLost,
    round,
  };
}

function rematch(room) {
  room.currentRound = null;
  room.status = RoomStatus.PLAYING;
  const round = createRound(room.language);
  room.currentRound = round;

  if (room.players.length > 0) {
    round.currentTurnPlayerId = room.players[0].id;
  }

  return round;
}

module.exports = {
  createRound,
  startRound,
  processGuess,
  rematch,
  getRevealedWord,
  isValidGuess,
};
