import { describe, expect, it } from 'vitest';
import {
	LanguageSchema,
	VisibilitySchema,
	RoomStatusSchema,
	PlayerSchema,
	RoundSchema,
	RoomSchema,
	MAX_WRONG_ATTEMPTS,
	MAX_PLAYERS_PER_ROOM
} from './models';

describe('LanguageSchema', () => {
	it('accepts "en" and "nl"', () => {
		expect(LanguageSchema.parse('en')).toBe('en');
		expect(LanguageSchema.parse('nl')).toBe('nl');
	});

	it('rejects other language codes', () => {
		expect(() => LanguageSchema.parse('de')).toThrow();
		expect(() => LanguageSchema.parse('')).toThrow();
	});
});

describe('VisibilitySchema', () => {
	it('accepts "public" and "private"', () => {
		expect(VisibilitySchema.parse('public')).toBe('public');
		expect(VisibilitySchema.parse('private')).toBe('private');
	});

	it('rejects unknown visibility values', () => {
		expect(() => VisibilitySchema.parse('secret')).toThrow();
	});
});

describe('RoomStatusSchema', () => {
	it('accepts waiting, playing, finished', () => {
		for (const s of ['waiting', 'playing', 'finished'] as const) {
			expect(RoomStatusSchema.parse(s)).toBe(s);
		}
	});

	it('rejects unknown statuses', () => {
		expect(() => RoomStatusSchema.parse('idle')).toThrow();
	});
});

describe('PlayerSchema', () => {
	it('requires id and name', () => {
		const p = PlayerSchema.parse({ id: 'p1', name: 'Joe' });
		expect(p).toEqual({ id: 'p1', name: 'Joe' });
	});

	it('rejects empty id or name', () => {
		expect(() => PlayerSchema.parse({ id: '', name: 'Joe' })).toThrow();
		expect(() => PlayerSchema.parse({ id: 'p1', name: '' })).toThrow();
	});
});

describe('RoundSchema', () => {
	const baseRound = {
		word: 'saloon',
		guessedLetters: ['s', 'a'],
		wrongAttempts: 1,
		status: 'active' as const,
		activePlayerId: 'p1'
	};

	it('accepts a well-formed active round', () => {
		expect(RoundSchema.parse(baseRound)).toEqual(baseRound);
	});

	it('requires a non-empty lowercase word', () => {
		expect(() => RoundSchema.parse({ ...baseRound, word: '' })).toThrow();
		expect(() => RoundSchema.parse({ ...baseRound, word: 'Saloon' })).toThrow();
		expect(() => RoundSchema.parse({ ...baseRound, word: 'sal oon' })).toThrow();
	});

	it('requires guessedLetters to be single lowercase letters', () => {
		expect(() => RoundSchema.parse({ ...baseRound, guessedLetters: ['ab'] })).toThrow();
		expect(() => RoundSchema.parse({ ...baseRound, guessedLetters: ['A'] })).toThrow();
	});

	it('requires wrongAttempts between 0 and MAX_WRONG_ATTEMPTS', () => {
		expect(() => RoundSchema.parse({ ...baseRound, wrongAttempts: -1 })).toThrow();
		expect(() =>
			RoundSchema.parse({ ...baseRound, wrongAttempts: MAX_WRONG_ATTEMPTS + 1 })
		).toThrow();
		expect(RoundSchema.parse({ ...baseRound, wrongAttempts: MAX_WRONG_ATTEMPTS })).toBeTruthy();
	});

	it('accepts won and lost statuses', () => {
		expect(RoundSchema.parse({ ...baseRound, status: 'won' })).toBeTruthy();
		expect(RoundSchema.parse({ ...baseRound, status: 'lost' })).toBeTruthy();
	});

	it('rejects unknown round status', () => {
		expect(() => RoundSchema.parse({ ...baseRound, status: 'draw' })).toThrow();
	});
});

describe('RoomSchema', () => {
	const baseRoom = {
		id: 'abc123',
		visibility: 'public' as const,
		language: 'en' as const,
		status: 'waiting' as const,
		players: [{ id: 'p1', name: 'Joe' }],
		round: null,
		createdAt: 1700000000000
	};

	it('accepts a waiting public room with one player and no round', () => {
		expect(RoomSchema.parse(baseRoom)).toEqual(baseRoom);
	});

	it('accepts a playing room with two players and a round', () => {
		const room = {
			...baseRoom,
			status: 'playing' as const,
			players: [
				{ id: 'p1', name: 'Joe' },
				{ id: 'p2', name: 'Averell' }
			],
			round: {
				word: 'saloon',
				guessedLetters: [],
				wrongAttempts: 0,
				status: 'active' as const,
				activePlayerId: 'p1'
			}
		};
		expect(RoomSchema.parse(room)).toEqual(room);
	});

	it(`rejects rooms with more than ${MAX_PLAYERS_PER_ROOM} players`, () => {
		const room = {
			...baseRoom,
			players: [
				{ id: 'p1', name: 'a' },
				{ id: 'p2', name: 'b' },
				{ id: 'p3', name: 'c' }
			]
		};
		expect(() => RoomSchema.parse(room)).toThrow();
	});

	it('rejects rooms with zero players', () => {
		expect(() => RoomSchema.parse({ ...baseRoom, players: [] })).toThrow();
	});

	it('rejects rooms with an empty id', () => {
		expect(() => RoomSchema.parse({ ...baseRoom, id: '' })).toThrow();
	});
});
