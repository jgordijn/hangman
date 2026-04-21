import { MAX_WRONG_ATTEMPTS, type Room } from '$lib/shared/models';

/**
 * Pure derivation of display-ready room state from the shared `Room`
 * model. All UI decisions (masked word, turn indicator, alphabet button
 * disabled state, end-state messaging) flow from this function so they
 * can be unit-tested without rendering a component.
 */

export type RoomPhase = 'waiting' | 'playing' | 'finished-won' | 'finished-lost';

export interface LetterKey {
	letter: string;
	guessed: boolean;
	correct: boolean;
}

export interface RoomView {
	phase: RoomPhase;
	round: Room['round'];
	maskedWord: string[];
	alphabet: LetterKey[];
	isMyTurn: boolean;
	activePlayerName: string;
	myPlayerName: string;
	remainingAttempts: number;
	shareLink: string;
}

export interface DeriveOptions {
	origin?: string | null;
}

const ALPHABET = 'abcdefghijklmnopqrstuvwxyz'.split('');

export function deriveRoomView(
	room: Room,
	viewerId: string | null,
	options: DeriveOptions = {}
): RoomView {
	const round = room.round;
	const guessed = new Set(round?.guessedLetters ?? []);
	const wordLetters = round ? [...round.word] : [];

	const phase: RoomPhase =
		room.status === 'waiting'
			? 'waiting'
			: round?.status === 'won'
				? 'finished-won'
				: round?.status === 'lost'
					? 'finished-lost'
					: 'playing';

	const maskedWord = wordLetters.map((ch) => (guessed.has(ch) ? ch : '_'));

	const alphabet: LetterKey[] = ALPHABET.map((letter) => {
		const wasGuessed = guessed.has(letter);
		return {
			letter,
			guessed: wasGuessed,
			correct: wasGuessed && round !== null && round.word.includes(letter)
		};
	});

	const isActiveRound = round?.status === 'active';
	const isMyTurn =
		isActiveRound && viewerId !== null && round!.activePlayerId === viewerId;

	const activePlayer = round
		? room.players.find((p) => p.id === round.activePlayerId)
		: undefined;
	const me = room.players.find((p) => p.id === viewerId);

	const remainingAttempts = round
		? MAX_WRONG_ATTEMPTS - round.wrongAttempts
		: MAX_WRONG_ATTEMPTS;

	const origin = options.origin === undefined ? inferOrigin() : options.origin;
	const shareLink = origin ? `${origin}/room/${room.id}` : '';

	return {
		phase,
		round,
		maskedWord,
		alphabet,
		isMyTurn,
		activePlayerName: activePlayer?.name ?? '',
		myPlayerName: me?.name ?? '',
		remainingAttempts,
		shareLink
	};
}

function inferOrigin(): string | null {
	const loc = (globalThis as { location?: { origin?: string } }).location;
	/* c8 ignore next */
	return loc?.origin ?? null;
}
