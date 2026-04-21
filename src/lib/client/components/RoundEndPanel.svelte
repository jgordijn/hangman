<script lang="ts">
	import type { RoomView } from '$lib/client/room-view';

	interface Props {
		view: RoomView;
		word: string;
		onRematch: () => void;
		onLeave: () => void;
	}
	let { view, word, onRematch, onLeave }: Props = $props();
	const isWon = $derived(view.phase === 'finished-won');
</script>

<section class="panel flex flex-col items-center gap-4 text-center animate-resultPop">
	{#if isWon}
		<h2 class="font-display text-4xl text-rustDark">Yeehaw! You cut him down!</h2>
		<p>The outlaw rides off into the sunset.</p>
	{:else}
		<h2 class="font-display text-4xl text-saddleDark">The rope held.</h2>
		<p>Better luck next round, partner.</p>
	{/if}

	<p class="font-display text-2xl tracking-widest">
		The word was <span class="text-rustDark">{word.toUpperCase()}</span>
	</p>

	<div class="flex gap-3 flex-wrap justify-center">
		<button type="button" class="btn-primary" onclick={onRematch}>Rematch</button>
		<button type="button" class="btn-ghost" onclick={onLeave}>Back to saloon</button>
	</div>
</section>
