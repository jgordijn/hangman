import { getContext, setContext } from 'svelte';
import type { GameStore } from './game-store';

const STORE_KEY = Symbol('game-store');
const BASE_URL_KEY = Symbol('public-base-url');

export function setGameStore(store: GameStore): void {
	setContext(STORE_KEY, store);
}

export function useGameStore(): GameStore {
	const store = getContext<GameStore | undefined>(STORE_KEY);
	if (!store) {
		throw new Error('useGameStore called outside of a gameStore context');
	}
	return store;
}

/** Holds a getter so the layout can keep updating the advertised URL. */
export function setPublicBaseUrl(getter: () => string | null): void {
	setContext(BASE_URL_KEY, getter);
}

export function usePublicBaseUrl(): () => string | null {
	const getter = getContext<(() => string | null) | undefined>(BASE_URL_KEY);
	return getter ?? (() => null);
}
