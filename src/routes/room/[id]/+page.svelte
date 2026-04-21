<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { onDestroy, onMount } from 'svelte';
	import { useGameStore, usePublicBaseUrl } from '$lib/client/context';
	import { deriveRoomView } from '$lib/client/room-view';
	import GameplayBoard from '$lib/client/components/GameplayBoard.svelte';
	import JoinForm from '$lib/client/components/JoinForm.svelte';
	import RoundEndPanel from '$lib/client/components/RoundEndPanel.svelte';
	import WaitingRoom from '$lib/client/components/WaitingRoom.svelte';
	import type { GameState } from '$lib/client/game-store';

	const store = useGameStore();
	let gs: GameState = $state(store.snapshot());
	const unsubscribe = store.subscribe((s) => (gs = s));
	onDestroy(unsubscribe);

	const roomId = $derived(page.params.id ?? '');
	const getBaseUrl = usePublicBaseUrl();
	const view = $derived(
		gs.room ? deriveRoomView(gs.room, gs.playerId, { origin: getBaseUrl() }) : null
	);

	onMount(() => {
		// If we already have a playerId in this room, re-subscribe; otherwise
		// we need to prompt for a name to join.
		if (gs.room?.id === roomId && gs.playerId) {
			store.subscribeRoom(roomId, gs.playerId);
		}
	});

	let hadRoom = $state(false);
	$effect(() => {
		if (gs.room) hadRoom = true;
		// Only navigate away if the user used to have a room and now doesn't.
		if (hadRoom && gs.room === null) {
			goto('/');
		}
	});

	function joinHere(name: string) {
		store.joinRoom(roomId, name);
	}

	function guess(letter: string) {
		store.guess(letter);
	}

	function rematch() {
		store.rematch();
	}

	function leave() {
		store.leave();
		void goto('/');
	}
</script>

<svelte:head>
	<title>Hangman Saloon · Room {roomId}</title>
</svelte:head>

{#if !gs.room || gs.room.id !== roomId}
	<div class="max-w-xl mx-auto" data-testid="room-join">
		<JoinForm
			label={`Joining table ${roomId.slice(0, 8)}…`}
			cta="Take a seat"
			onJoin={joinHere}
		/>
		{#if gs.lastError}
			<p class="mt-3 panel text-center text-rustDark" role="alert">
				{gs.lastError.message}
			</p>
		{/if}
	</div>
{:else if view}
	<div class="flex flex-col gap-6">
		<header class="flex items-center justify-between flex-wrap gap-2">
			<h2 class="font-display text-2xl">
				Table #{gs.room.id.slice(0, 6)}
				<span class="text-rustDark">
					{gs.room.language === 'en' ? '🇬🇧 English' : '🇳🇱 Nederlands'}
				</span>
			</h2>
			<button type="button" class="btn-ghost" onclick={leave}>Leave table</button>
		</header>

		{#if view.phase === 'waiting'}
			<WaitingRoom shareLink={view.shareLink} onLeave={leave} />
		{:else if view.phase === 'playing'}
			<GameplayBoard {view} onGuess={guess} />
		{:else}
			<GameplayBoard {view} onGuess={guess} />
			<RoundEndPanel
				{view}
				word={gs.room.round?.word ?? ''}
				onRematch={rematch}
				onLeave={leave}
			/>
		{/if}
	</div>
{/if}
