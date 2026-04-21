<script lang="ts">
	import type { RoomView } from '$lib/client/room-view';
	import HangmanScene from './HangmanScene.svelte';
	import LetterGrid from './LetterGrid.svelte';

	interface Props {
		view: RoomView;
		onGuess: (letter: string) => void;
	}
	let { view, onGuess }: Props = $props();

	let shake = $state(false);
	let lastWrongCount = $state(0);
	$effect(() => {
		// Initialize once the view is available.
		if (lastWrongCount === 0) lastWrongCount = view.round?.wrongAttempts ?? 0;
	});

	$effect(() => {
		const current = view.round?.wrongAttempts ?? 0;
		if (current > lastWrongCount) {
			shake = true;
			setTimeout(() => (shake = false), 500);
		}
		lastWrongCount = current;
	});
</script>

<section class="panel flex flex-col gap-6" data-testid="gameplay-board">
	<div class="flex flex-col md:flex-row gap-6 items-center">
		<HangmanScene wrongAttempts={view.round?.wrongAttempts ?? 0} {shake} />

		<div class="flex-1 flex flex-col gap-4 w-full">
			<div class="flex items-center justify-between flex-wrap gap-2">
				<p class="font-display uppercase tracking-widest text-sm text-saddleDark/80">
					Attempts left: <span class="text-rustDark">{view.remainingAttempts}</span>
				</p>
				<p class="font-display uppercase tracking-widest text-sm text-saddleDark/80">
					{#if view.isMyTurn}
						<span class="text-rustDark" data-testid="turn-indicator">Your turn, {view.myPlayerName}</span>
					{:else}
						<span data-testid="turn-indicator">Waiting on {view.activePlayerName}…</span>
					{/if}
				</p>
			</div>

			<div
				class="flex justify-center gap-2 flex-wrap font-display text-3xl md:text-5xl tracking-widest"
				data-testid="masked-word"
			>
				{#each view.maskedWord as ch, i (i)}
					<span
						class="w-10 md:w-14 border-b-4 border-saddleDark text-center pb-1"
						class:animate-reveal={ch !== '_'}
					>
						{ch === '_' ? '\u00a0' : ch.toUpperCase()}
					</span>
				{/each}
			</div>
		</div>
	</div>

	<LetterGrid alphabet={view.alphabet} disabled={!view.isMyTurn} {onGuess} />
</section>
