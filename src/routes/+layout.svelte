<script lang="ts">
	import '../app.css';
	import { onMount, onDestroy } from 'svelte';
	import { createGameStore, type GameStore } from '$lib/client/game-store';
	import { setGameStore, setPublicBaseUrl } from '$lib/client/context';
	import AmbientScene from '$lib/client/components/AmbientScene.svelte';

	let store: GameStore | null = $state(null);
	let publicBaseUrl = $state<string | null>(null);

	setPublicBaseUrl(() => publicBaseUrl);

	onMount(() => {
		store = createGameStore({});
		setGameStore(store);
		fetch('/api/config')
			.then((r) => r.json())
			.then((cfg: { publicBaseUrl: string }) => {
				publicBaseUrl = cfg.publicBaseUrl;
			})
			.catch(() => {
				publicBaseUrl = null;
			});
	});

	onDestroy(() => {
		store?.close();
	});

	let { children } = $props();
</script>

<div class="min-h-full flex flex-col">
	<header class="px-6 py-4 border-b-4 border-saddleDark bg-parchmentDark/70">
		<div class="max-w-5xl mx-auto flex items-center justify-between gap-4">
			<a href="/" class="flex items-center gap-3 group">
				<span class="text-4xl">🤠</span>
				<h1
					class="font-display text-2xl md:text-3xl tracking-widest text-saddleDark group-hover:text-rustDark transition-colors"
				>
					Hangman Saloon
				</h1>
			</a>
			<span class="font-display uppercase text-xs tracking-widest text-rustDark hidden sm:inline">
				Two Guns · One Rope
			</span>
		</div>
	</header>

	<main class="flex-1 relative overflow-hidden">
		<AmbientScene />
		<div class="relative z-10 max-w-5xl mx-auto px-4 md:px-6 py-6 md:py-10">
			{#if store}
				{@render children()}
			{:else}
				<p class="font-display text-center text-xl text-saddleDark">Saddling up…</p>
			{/if}
		</div>
	</main>

	<footer
		class="px-6 py-3 border-t-4 border-saddleDark bg-parchmentDark/70 text-center text-sm font-display uppercase tracking-widest text-saddleDark/80"
	>
		Built in the dusty frontier of Bun + SvelteKit
	</footer>
</div>
