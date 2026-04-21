import { describe, expect, it } from 'vitest';
import { GameEngine } from './game-engine';
import { RoomManager } from './room-manager';

/**
 * End-to-end verification that the room manager and game engine compose
 * correctly: create a public Dutch room, a second player joins, a round
 * starts from the Dutch word bank, guesses alternate, and a rematch
 * preserves the language.
 */
describe('room-manager + game-engine integration', () => {
	it('runs a full Dutch room: create → join → play → rematch', () => {
		const rooms = new RoomManager();
		const engine = new GameEngine({
			// deterministic word choice
			pickRandom: (items) => items[0],
			getWords: (lang) => (lang === 'nl' ? ['paard'] : ['horse'])
		});

		const { room } = rooms.createRoom({
			visibility: 'public',
			language: 'nl',
			hostName: 'Joe'
		});
		expect(rooms.listPublicWaitingRooms()[0]).toMatchObject({
			language: 'nl',
			playerCount: 1
		});

		const joined = rooms.joinRoom(room.id, { playerName: 'Averell' });
		expect(joined.room.status).toBe('playing');
		expect(rooms.listPublicWaitingRooms()).toHaveLength(0); // no longer joinable

		const withRound = rooms.updateRoom(engine.startRound(joined.room));
		expect(withRound.round?.word).toBe('paard');

		// Play through the word 'paard' with alternating turns.
		const letters = ['p', 'a', 'r', 'd'];
		let active = withRound.round!.activePlayerId;
		let current = withRound;
		for (const letter of letters) {
			current = rooms.updateRoom(engine.guess(current, { playerId: active, letter }));
			active = current.round!.activePlayerId;
		}
		expect(current.round?.status).toBe('won');
		expect(current.status).toBe('finished');

		// Rematch preserves language.
		const rematched = rooms.updateRoom(engine.startRound(current));
		expect(rematched.language).toBe('nl');
		expect(rematched.status).toBe('playing');
		expect(rematched.round?.word).toBe('paard');
	});
});
