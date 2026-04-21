import { getContext, setContext } from 'svelte';
import type { GameStore } from './game-store';

const KEY = Symbol('game-store');

export function setGameStore(store: GameStore): void {
	setContext(KEY, store);
}

export function useGameStore(): GameStore {
	const store = getContext<GameStore | undefined>(KEY);
	if (!store) {
		throw new Error('useGameStore called outside of a gameStore context');
	}
	return store;
}
