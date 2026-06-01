'use strict';

class Player {
  constructor(id, name, role) {
    this.id = id;
    this.name = name;
    this.role = role;
  }

  toPublicJSON() {
    return {
      id: this.id,
      name: this.name,
      role: this.role
    };
  }
}

class Round {
  constructor(word, activePlayerId) {
    this.word = word.toUpperCase();
    this.activePlayerId = activePlayerId;
    this.guessedLetters = [];
    this.wrongAttempts = 0;
    this.maxWrongAttempts = 6;
    this.outcome = 'playing';
    this.puzzle = new Array(this.word.length).fill('_');
  }

  toPublicJSON() {
    return {
      guessedLetters: this.guessedLetters,
      wrongAttempts: this.wrongAttempts,
      maxWrongAttempts: this.maxWrongAttempts,
      activePlayerId: this.activePlayerId,
      puzzle: this.puzzle,
      outcome: this.outcome,
      word: this.outcome !== 'playing' ? this.word : undefined
    };
  }

  guess(letter, playerId, nextPlayerId) {
    const ucLetter = letter.toUpperCase();
    
    // Check if it's the player's turn
    if (this.activePlayerId !== playerId) {
      return { success: false, error: `It's ${this.activePlayerId}'s turn` };
    }

    // Check if duplicate
    if (this.guessedLetters.includes(ucLetter)) {
      return { success: false, error: 'Letter already guessed' };
    }

    // Process guess
    this.guessedLetters.push(ucLetter);

    if (this.word.includes(ucLetter)) {
      // Reveal letters in puzzle
      for (let i = 0; i < this.word.length; i++) {
        if (this.word[i] === ucLetter) {
          this.puzzle[i] = ucLetter;
        }
      }

      // Check win condition
      if (!this.puzzle.includes('_')) {
        this.outcome = 'won';
        return { success: true };
      }
    } else {
      // Wrong guess
      this.wrongAttempts++;
      
      // Check loss condition
      if (this.wrongAttempts >= this.maxWrongAttempts) {
        this.outcome = 'lost';
        return { success: true };
      }
    }

    // Alternate turn
    this.activePlayerId = nextPlayerId;
    return { success: true };
  }
}

class Room {
  constructor(id, hostPlayer, visibility = 'public', language = 'en') {
    this.id = id;
    this.visibility = visibility;
    this.language = language;
    this.status = 'waiting';
    this.players = [hostPlayer];
    this.round = null;
  }

  toPublicJSON() {
    return {
      id: this.id,
      visibility: this.visibility,
      language: this.language,
      status: this.status,
      players: this.players.map(p => p.toPublicJSON()),
      round: this.round ? this.round.toPublicJSON() : null
    };
  }

  addPlayer(player) {
    if (this.players.length >= 2) {
      return false;
    }
    this.players.push(player);
    return true;
  }

  removePlayer(playerId) {
    this.players = this.players.filter(p => p.id !== playerId);
  }

  startRound(word) {
    this.status = 'playing';
    // Host (players[0]) goes first
    const hostId = this.players[0].id;
    this.round = new Round(word, hostId);
  }
}

module.exports = {
  Player,
  Round,
  Room
};
