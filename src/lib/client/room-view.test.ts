import { describe, expect, it } from 'vitest';
import { deriveRoomView } from './room-view';
import type { Room } from '$lib/shared/models';
import { MAX_WRONG_ATTEMPTS } from '$lib/shared/models';

const baseRoom: Room = {
	id: 'r1',
	visibility: 'public',
	language: 'en',
	status: 'playing',
	players: [
		{ id: 'p1', name: 'Joe' },
		{ id: 'p2', name: 'Averell' }
	],
	round: {
		word: 'saloon',
		guessedLetters: ['s', 'a'],
		wrongAttempts: 1,
		status: 'active',
		activePlayerId: 'p1'
	},
	createdAt: 1
};

describe('deriveRoomView — masked word', () => {
	it('reveals guessed letters and masks the rest with underscores', () => {
		const view = deriveRoomView(baseRoom, 'p1');
		expect(view.maskedWord).toEqual(['s', 'a', '_', '_', '_', '_']);
	});

	it('masks the whole word before any guesses', () => {
		const room: Room = {
			...baseRoom,
			round: { ...baseRoom.round!, guessedLetters: [], wrongAttempts: 0 }
		};
		const view = deriveRoomView(room, 'p1');
		expect(view.maskedWord).toEqual(['_', '_', '_', '_', '_', '_']);
	});

	it('returns a null round view when no round has started', () => {
		const view = deriveRoomView({ ...baseRoom, status: 'waiting', round: null }, 'p1');
		expect(view.round).toBeNull();
		expect(view.maskedWord).toEqual([]);
	});
});

describe('deriveRoomView — turn state', () => {
	it('marks it-is-my-turn when the viewer is the active player', () => {
		expect(deriveRoomView(baseRoom, 'p1').isMyTurn).toBe(true);
		expect(deriveRoomView(baseRoom, 'p2').isMyTurn).toBe(false);
	});

	it('labels the active and other player for display', () => {
		const view = deriveRoomView(baseRoom, 'p2');
		expect(view.activePlayerName).toBe('Joe');
		expect(view.myPlayerName).toBe('Averell');
	});

	it('my-turn is false when the round is over even if activePlayerId matches', () => {
		const room: Room = {
			...baseRoom,
			round: { ...baseRoom.round!, status: 'won' }
		};
		expect(deriveRoomView(room, 'p1').isMyTurn).toBe(false);
	});

	it('my-turn is false when the viewer is not in the room', () => {
		expect(deriveRoomView(baseRoom, 'ghost').isMyTurn).toBe(false);
		expect(deriveRoomView(baseRoom, null).isMyTurn).toBe(false);
	});
});

describe('deriveRoomView — alphabet + wrong attempts', () => {
	it('returns the full alphabet with disabled state for already-guessed letters', () => {
		const view = deriveRoomView(baseRoom, 'p1');
		const byLetter = new Map(view.alphabet.map((k) => [k.letter, k]));
		expect(byLetter.get('s')?.guessed).toBe(true);
		expect(byLetter.get('s')?.correct).toBe(true);
		expect(byLetter.get('a')?.guessed).toBe(true);
		expect(byLetter.get('b')?.guessed).toBe(false);
		expect(view.alphabet).toHaveLength(26);
	});

	it('marks wrong-guessed letters as guessed but not correct', () => {
		const room: Room = {
			...baseRoom,
			round: { ...baseRoom.round!, guessedLetters: ['s', 'z'], wrongAttempts: 1 }
		};
		const view = deriveRoomView(room, 'p1');
		const z = view.alphabet.find((k) => k.letter === 'z')!;
		expect(z.guessed).toBe(true);
		expect(z.correct).toBe(false);
	});

	it('computes remaining attempts', () => {
		expect(deriveRoomView(baseRoom, 'p1').remainingAttempts).toBe(MAX_WRONG_ATTEMPTS - 1);
	});
});

describe('deriveRoomView — phase', () => {
	it('labels a waiting room as waiting', () => {
		const view = deriveRoomView({ ...baseRoom, status: 'waiting', round: null }, 'p1');
		expect(view.phase).toBe('waiting');
	});

	it('labels an active round as playing', () => {
		expect(deriveRoomView(baseRoom, 'p1').phase).toBe('playing');
	});

	it('labels a won round as finished-won', () => {
		const room: Room = {
			...baseRoom,
			status: 'finished',
			round: { ...baseRoom.round!, status: 'won' }
		};
		expect(deriveRoomView(room, 'p1').phase).toBe('finished-won');
	});

	it('labels a lost round as finished-lost', () => {
		const room: Room = {
			...baseRoom,
			status: 'finished',
			round: { ...baseRoom.round!, status: 'lost' }
		};
		expect(deriveRoomView(room, 'p1').phase).toBe('finished-lost');
	});
});

describe('deriveRoomView — share link', () => {
	it('builds a direct room link from the window origin', () => {
		const view = deriveRoomView(baseRoom, 'p1', { origin: 'https://example.com' });
		expect(view.shareLink).toBe('https://example.com/room/r1');
	});

	it('returns an empty share link when origin is unknown', () => {
		const view = deriveRoomView(baseRoom, 'p1', { origin: null });
		expect(view.shareLink).toBe('');
	});
});
