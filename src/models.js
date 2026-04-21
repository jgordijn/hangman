/**
 * @typedef {'public' | 'private'} Visibility
 * @typedef {'waiting' | 'playing' | 'finished'} RoomStatus
 * @typedef {'dutch' | 'english'} Language
 *
 * @typedef {Object} Player
 * @property {string} id
 * @property {string} name
 *
 * @typedef {Object} Round
 * @property {string} word
 * @property {string[]} guessedLetters
 * @property {number} wrongAttempts
 * @property {number} maxWrongAttempts
 * @property {boolean} isComplete
 * @property {boolean} isWon
 * @property {string|null} currentTurnPlayerId
 *
 * @typedef {Object} Room
 * @property {string} id
 * @property {string} code
 * @property {Visibility} visibility
 * @property {Language} language
 * @property {RoomStatus} status
 * @property {Player[]} players
 * @property {Round|null} currentRound
 * @property {number} maxPlayers
 */

const Visibility = {
  PUBLIC: 'public',
  PRIVATE: 'private',
};

const RoomStatus = {
  WAITING: 'waiting',
  PLAYING: 'playing',
  FINISHED: 'finished',
};

const Language = {
  DUTCH: 'dutch',
  ENGLISH: 'english',
};

const GameConfig = {
  MAX_PLAYERS: 2,
  MAX_WRONG_ATTEMPTS: 6,
};

module.exports = {
  Visibility,
  RoomStatus,
  Language,
  GameConfig,
};
