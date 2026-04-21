import { describe, expect, it, vi } from 'vitest';
import { GameEngine, type GameEngineDeps } from './game-engine';
import type { Room } from '$lib/shared/models';
import { MAX_WRONG_ATTEMPTS } from '$lib/shared/models';

function makeEngine(overrides: Partial<GameEngineDeps> = {}): GameEngine {
	return new GameEngine({
		// Deterministic choice of word: always the first candidate.
		pickRandom: (items) => items[0],
		getWords: (lang) => (lang === 'en' ? ['saloon', 'wagon'] : ['paard', 'wagen']),
		...overrides
	});
}

function playingRoom(partial: Partial<Room> = {}): Room {
	return {
		id: 'r1',
		visibility: 'public',
		language: 'en',
		status: 'playing',
		players: [
			{ id: 'p1', name: 'Joe' },
			{ id: 'p2', name: 'Averell' }
		],
		round: null,
		createdAt: 1,
		...partial
	};
}

describe('GameEngine.startRound (3.3, 3.5)', () => {
	it('picks a word from the curated list for the room language', () => {
		const engine = makeEngine({ pickRandom: (items) => items[1] });
		const room = engine.startRound(playingRoom());
		expect(room.round?.word).toBe('wagon');
		expect(room.status).toBe('playing');
	});

	it('uses the Dutch list for a Dutch room', () => {
		const engine = makeEngine();
		const room = engine.startRound(playingRoom({ language: 'nl' }));
		expect(room.round?.word).toBe('paard');
	});

	it('initializes the round with no guesses, no wrong attempts, active status', () => {
		const engine = makeEngine();
		const room = engine.startRound(playingRoom());
		expect(room.round).toMatchObject({
			guessedLetters: [],
			wrongAttempts: 0,
			status: 'active'
		});
	});

	it('assigns the first player as the active player', () => {
		const engine = makeEngine();
		const room = engine.startRound(playingRoom());
		expect(room.round?.activePlayerId).toBe('p1');
	});

	it('refuses to start a round with fewer than two players', () => {
		const engine = makeEngine();
		const solo = playingRoom({
			status: 'waiting',
			players: [{ id: 'p1', name: 'Joe' }]
		});
		expect(() => engine.startRound(solo)).toThrow(/two players/);
	});

	it('throws when no words are available for the language', () => {
		const engine = makeEngine({ getWords: () => [] });
		expect(() => engine.startRound(playingRoom())).toThrow(/no words/i);
	});

	it('rematch preserves language and rotates the active player (3.5)', () => {
		const engine = makeEngine();
		const first = engine.startRound(playingRoom());
		expect(first.round?.activePlayerId).toBe('p1');
		// Finish the round (simulate a loss) then rematch:
		const lost: Room = {
			...first,
			status: 'finished',
			round: {
				...first.round!,
				status: 'lost',
				wrongAttempts: MAX_WRONG_ATTEMPTS
			}
		};
		const rematch = engine.startRound(lost);
		expect(rematch.language).toBe('en');
		expect(rematch.status).toBe('playing');
		expect(rematch.round?.activePlayerId).toBe('p2');
	});
});

describe('GameEngine.guess — validation', () => {
	const engine = makeEngine();

	it('rejects a guess when the room has no active round', () => {
		const room = playingRoom({ round: null });
		expect(() => engine.guess(room, { playerId: 'p1', letter: 'a' })).toThrow(/no active round/i);
	});

	it('rejects a guess from a player who is not in the room', () => {
		const room = engine.startRound(playingRoom());
		expect(() => engine.guess(room, { playerId: 'ghost', letter: 'a' })).toThrow(
			/not in this room/
		);
	});

	it('rejects guesses when it is not the player’s turn (3.6)', () => {
		const room = engine.startRound(playingRoom());
		expect(() => engine.guess(room, { playerId: 'p2', letter: 'a' })).toThrow(/turn/);
	});

	it('rejects non-letter guesses', () => {
		const room = engine.startRound(playingRoom());
		expect(() => engine.guess(room, { playerId: 'p1', letter: '1' })).toThrow(/letter/);
		expect(() => engine.guess(room, { playerId: 'p1', letter: 'ab' })).toThrow(/letter/);
		expect(() => engine.guess(room, { playerId: 'p1', letter: '' })).toThrow(/letter/);
	});

	it('rejects duplicate guesses (3.4)', () => {
		const room = engine.startRound(playingRoom());
		const afterA = engine.guess(room, { playerId: 'p1', letter: 'a' });
		// After a valid guess it's now p2's turn; still rejecting duplicates:
		expect(() => engine.guess(afterA, { playerId: 'p2', letter: 'a' })).toThrow(/already/);
	});

	it('rejects a guess when the round is already won or lost', () => {
		const room = engine.startRound(playingRoom());
		const won: Room = {
			...room,
			round: { ...room.round!, status: 'won' }
		};
		expect(() => engine.guess(won, { playerId: 'p1', letter: 'z' })).toThrow(/over/);
	});

	it('normalizes uppercase letters to lowercase', () => {
		const room = engine.startRound(playingRoom());
		const next = engine.guess(room, { playerId: 'p1', letter: 'A' });
		expect(next.round?.guessedLetters).toContain('a');
	});
});

describe('GameEngine.guess — correct guesses (3.4, 3.6)', () => {
	it('records a correct letter and alternates the turn', () => {
		const engine = makeEngine();
		const room = engine.startRound(playingRoom()); // word: saloon, p1 active
		const next = engine.guess(room, { playerId: 'p1', letter: 'a' });
		expect(next.round?.guessedLetters).toContain('a');
		expect(next.round?.wrongAttempts).toBe(0);
		expect(next.round?.activePlayerId).toBe('p2');
		expect(next.round?.status).toBe('active');
		expect(next.status).toBe('playing');
	});

	it('wins the round when all letters are revealed', () => {
		const engine = makeEngine();
		let room = engine.startRound(playingRoom()); // saloon
		const turns = ['s', 'a', 'l', 'o', 'n']; // s,a,l,o,n — alternating
		const order = ['p1', 'p2', 'p1', 'p2', 'p1'];
		for (let i = 0; i < turns.length; i++) {
			room = engine.guess(room, { playerId: order[i], letter: turns[i] });
		}
		expect(room.round?.status).toBe('won');
		expect(room.status).toBe('finished');
	});
});

describe('GameEngine.guess — wrong guesses (3.4)', () => {
	it('increments wrongAttempts and alternates turn on a miss', () => {
		const engine = makeEngine();
		const room = engine.startRound(playingRoom()); // saloon
		const next = engine.guess(room, { playerId: 'p1', letter: 'z' });
		expect(next.round?.wrongAttempts).toBe(1);
		expect(next.round?.guessedLetters).toContain('z');
		expect(next.round?.activePlayerId).toBe('p2');
		expect(next.round?.status).toBe('active');
	});

	it('loses the round on the final allowed wrong attempt', () => {
		const engine = makeEngine();
		let room = engine.startRound(playingRoom()); // saloon
		const missLetters = ['b', 'c', 'd', 'e', 'f', 'g']; // 6 misses
		let active = 'p1';
		for (const letter of missLetters) {
			room = engine.guess(room, { playerId: active, letter });
			active = active === 'p1' ? 'p2' : 'p1';
		}
		expect(room.round?.wrongAttempts).toBe(MAX_WRONG_ATTEMPTS);
		expect(room.round?.status).toBe('lost');
		expect(room.status).toBe('finished');
	});
});

describe('GameEngine — rematch language preservation (3.5)', () => {
	it('keeps the Dutch language across rematches', () => {
		const engine = makeEngine();
		const start = engine.startRound(playingRoom({ language: 'nl' })); // paard
		const finished: Room = {
			...start,
			status: 'finished',
			round: { ...start.round!, status: 'won' }
		};
		const rematch = engine.startRound(finished);
		expect(rematch.language).toBe('nl');
		expect(['paard', 'wagen']).toContain(rematch.round?.word);
	});
});

describe('GameEngine — defaults', () => {
	it('uses Math.random when no pickRandom is supplied', () => {
		const engine = new GameEngine({ getWords: () => ['alpha', 'beta', 'gamma'] });
		const room = engine.startRound(playingRoom());
		expect(['alpha', 'beta', 'gamma']).toContain(room.round?.word);
	});

	it('default getWords uses the bundled word bank', () => {
		const spy = vi.spyOn(Math, 'random').mockReturnValue(0);
		const engine = new GameEngine();
		const room = engine.startRound(playingRoom());
		expect(room.round?.word).toMatch(/^[a-z]+$/);
		spy.mockRestore();
	});
});
