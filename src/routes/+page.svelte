<script lang="ts">
	import { goto } from '$app/navigation';
	import { onDestroy, onMount } from 'svelte';
	import { useGameStore } from '$lib/client/context';
	import RoomCard from '$lib/client/components/RoomCard.svelte';
	import CreateRoomForm from '$lib/client/components/CreateRoomForm.svelte';
	import JoinForm from '$lib/client/components/JoinForm.svelte';
	import type { GameState } from '$lib/client/game-store';

	const store = useGameStore();
	let gs: GameState = $state(store.snapshot());
	const unsubscribe = store.subscribe((s) => (gs = s));
	onDestroy(unsubscribe);

	let playerName = $state('');
	let roomLinkInput = $state('');

	// When this page navigates the client to a joined room, push to the
	// room route. We only arm the effect after an explicit create/join
	// action — otherwise landing on `/` after leaving a room would bounce
	// right back before the `left-room` frame arrives.
	let navigationArmed = $state(false);
	$effect(() => {
		if (navigationArmed && gs.room && gs.playerId) {
			navigationArmed = false;
			goto(`/room/${gs.room.id}`);
		}
	});

	function handleCreate(input: {
		visibility: 'public' | 'private';
		language: 'en' | 'nl';
		playerName: string;
	}) {
		playerName = input.playerName;
		navigationArmed = true;
		store.createRoom(input);
	}

	function handleJoinById(roomId: string, name: string) {
		if (!roomId) return;
		playerName = name;
		navigationArmed = true;
		store.joinRoom(roomId, name);
	}

	function handleJoinRandom(name: string) {
		playerName = name;
		navigationArmed = true;
		store.joinRandom(name);
	}

	function extractRoomId(input: string): string {
		const trimmed = input.trim();
		const match = trimmed.match(/\/room\/([^/?#\s]+)/);
		return match ? match[1] : trimmed;
	}

	onMount(() => {
		store.clearError();
	});
</script>

<div class="flex flex-col gap-8">
	<section class="text-center panel">
		<h2 class="font-display text-3xl md:text-4xl">Welcome to the Hangman Saloon</h2>
		<p class="mt-2">
			Two partners, one rope, a curated Dutch or English word. Pick a public table, create your own,
			or join by link.
		</p>
		{#if gs.lastError}
			<p
				role="alert"
				class="mt-3 inline-block rounded border-2 border-rustDark bg-rust/30 px-3 py-1 text-rustDark"
			>
				{gs.lastError.code === 'no-rooms'
					? 'No public rooms right now — open a new one!'
					: gs.lastError.message}
			</p>
		{/if}
	</section>

	<section class="flex flex-col gap-3" aria-labelledby="lobby-heading">
		<h2 id="lobby-heading" class="font-display text-2xl">Public tables</h2>
		{#if gs.lobby.length === 0}
			<p class="panel italic text-center">No tables yet — be the first to deal 'em in.</p>
		{:else}
			<div class="grid md:grid-cols-2 gap-4">
				{#each gs.lobby as room (room.id)}
					<RoomCard
						{room}
						onJoin={(id) => handleJoinById(id, playerName || 'Partner')}
					/>
				{/each}
			</div>
		{/if}
	</section>

	<section class="grid md:grid-cols-2 gap-6">
		<CreateRoomForm onCreate={handleCreate} defaultName={playerName} />

		<div class="flex flex-col gap-6">
			<JoinForm
				label="Join a random public table"
				cta="Join random"
				onJoin={handleJoinRandom}
				defaultName={playerName}
			/>

			<form
				class="panel flex flex-col gap-3"
				onsubmit={(e) => {
					e.preventDefault();
					handleJoinById(extractRoomId(roomLinkInput), playerName || 'Partner');
				}}
			>
				<h2 class="font-display text-2xl">Join by link</h2>
				<label class="flex flex-col gap-1">
					<span class="font-display uppercase text-sm tracking-widest">Room link or id</span>
					<input
						bind:value={roomLinkInput}
						type="text"
						placeholder="https://…/room/abc123"
						class="border-4 border-saddleDark bg-parchment px-3 py-2 rounded-md font-body"
					/>
				</label>
				<button type="submit" class="btn-primary self-start" disabled={!roomLinkInput.trim()}>
					Follow the link
				</button>
			</form>
		</div>
	</section>
</div>
