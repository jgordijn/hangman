import {
	MAX_PLAYERS_PER_ROOM,
	MAX_WRONG_ATTEMPTS,
	type Language,
	type Room,
	type Round
} from '$lib/shared/models';
import { getWordsForLanguage } from './word-bank';

/**
 * Pure game-rule logic: starting a round, validating guesses, advancing
 * turns, and detecting win/loss outcomes.
 *
 * The engine never mutates its inputs. Each public method takes the
 * current `Room` and returns a new `Room` that callers (e.g.
 * `RoomManager`) persist.
 */

export interface GameEngineDeps {
	pickRandom<T>(items: readonly T[]): T;
	getWords(language: Language): readonly string[];
}

export interface GuessInput {
	playerId: string;
	letter: string;
}

const defaultDeps: GameEngineDeps = {
	pickRandom: (items) => items[Math.floor(Math.random() * items.length)],
	getWords: getWordsForLanguage
};

export class GameEngine {
	private readonly deps: GameEngineDeps;

	constructor(deps: Partial<GameEngineDeps> = {}) {
		this.deps = { ...defaultDeps, ...deps };
	}

	/**
	 * Starts a new round in the given room. Used both for the first round
	 * when a second player joins and for rematches after a finished round.
	 *
	 * The active player for the new round rotates: the player who did NOT
	 * go first in the previous round (if any) starts this one. This gives
	 * a natural rematch feel and keeps things fair over multiple rounds.
	 */
	startRound(room: Room): Room {
		if (room.players.length !== MAX_PLAYERS_PER_ROOM) {
			throw new Error('Cannot start a round without two players');
		}
		const words = this.deps.getWords(room.language);
		if (words.length === 0) {
			throw new Error(`No words available for language "${room.language}"`);
		}
		const word = this.deps.pickRandom(words);
		const previousStarterIndex = room.round
			? room.players.findIndex((p) => p.id === room.round!.activePlayerId)
			: -1;
		const nextStarterIndex =
			previousStarterIndex === -1
				? 0 // first round ever in this room
				: (previousStarterIndex + 1) % room.players.length;
		const round: Round = {
			word,
			guessedLetters: [],
			wrongAttempts: 0,
			status: 'active',
			activePlayerId: room.players[nextStarterIndex].id
		};
		return { ...room, status: 'playing', round };
	}

	guess(room: Room, input: GuessInput): Room {
		const round = room.round;
		if (!round) throw new Error('No active round in this room');
		if (round.status !== 'active') throw new Error('Round is already over');

		const player = room.players.find((p) => p.id === input.playerId);
		if (!player) throw new Error('Player is not in this room');
		if (round.activePlayerId !== input.playerId) {
			throw new Error(`It is not your turn (active player: ${round.activePlayerId})`);
		}

		const letter = input.letter.toLowerCase();
		if (!/^[a-z]$/.test(letter)) {
			throw new Error('Guess must be a single letter');
		}
		if (round.guessedLetters.includes(letter)) {
			throw new Error(`Letter "${letter}" has already been guessed`);
		}

		const isCorrect = round.word.includes(letter);
		const guessedLetters = [...round.guessedLetters, letter];
		const wrongAttempts = isCorrect ? round.wrongAttempts : round.wrongAttempts + 1;
		const solved = [...round.word].every((ch) => guessedLetters.includes(ch));
		let status: Round['status'] = 'active';
		if (solved) status = 'won';
		else if (wrongAttempts >= MAX_WRONG_ATTEMPTS) status = 'lost';

		const nextActiveId =
			status === 'active'
				? otherPlayer(room, input.playerId).id
				: round.activePlayerId; // no further turns; keep the last mover recorded

		const updatedRound: Round = {
			...round,
			guessedLetters,
			wrongAttempts,
			status,
			activePlayerId: nextActiveId
		};
		return {
			...room,
			status: status === 'active' ? 'playing' : 'finished',
			round: updatedRound
		};
	}
}

function otherPlayer(room: Room, playerId: string) {
	const other = room.players.find((p) => p.id !== playerId);
	// `guess` only reaches this helper after verifying the player exists and
	// (via the 2-player invariant) there is exactly one other player.
	/* c8 ignore next */
	if (!other) throw new Error('Room has no other player');
	return other;
}
