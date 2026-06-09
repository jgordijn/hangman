export function statusMessage(room, playerId) {
  if (room.status === 'waiting') {
    return 'Waiting for a second outlaw to ride into town…';
  }
  if (room.status === 'finished') {
    return room.round.outcome === 'won'
      ? `You saved the outlaw! The word was “${room.round.word}”.`
      : `The rope dropped… The word was “${room.round.word}”.`;
  }
  if (room.activePlayerId === playerId) {
    return 'Your turn, partner — pick a letter.';
  }
  const activePlayer = room.players.find((p) => p.id === room.activePlayerId);
  return `${activePlayer.name} is picking a letter…`;
}

export function canGuess(room, playerId) {
  return room.status === 'playing' && room.activePlayerId === playerId;
}

export function letterStates(round) {
  if (!round) {
    return {};
  }
  const states = {};
  for (const letter of round.guessedLetters) {
    states[letter] = round.maskedWord.includes(letter) ? 'correct' : 'wrong';
  }
  return states;
}

export function displayedLetters(round) {
  return round.word ? [...round.word] : round.maskedWord;
}

export function extractRoomId(input) {
  const text = (input ?? '').trim();
  const fromLink = text.match(/\/room\/([a-z0-9]+)/);
  if (fromLink) {
    return fromLink[1];
  }
  return /^[a-z0-9]{4,}$/.test(text) ? text : null;
}
