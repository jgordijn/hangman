<script lang="ts">
	import type { Language, Visibility } from '$lib/shared/models';

	interface Props {
		onCreate: (input: { visibility: Visibility; language: Language; playerName: string }) => void;
		defaultName?: string;
	}
	let { onCreate, defaultName = '' }: Props = $props();

	let playerName = $state(defaultName);
	let visibility = $state<Visibility>('public');
	let language = $state<Language>('en');

	function submit(event: Event) {
		event.preventDefault();
		const name = playerName.trim();
		if (name.length === 0) return;
		onCreate({ visibility, language, playerName: name });
	}
</script>

<form class="panel flex flex-col gap-4" onsubmit={submit} data-testid="create-room-form">
	<h2 class="font-display text-2xl">Saddle up a new table</h2>

	<label class="flex flex-col gap-1">
		<span class="font-display uppercase text-sm tracking-widest">Your name</span>
		<input
			bind:value={playerName}
			type="text"
			required
			minlength="1"
			maxlength="20"
			placeholder="Joe"
			class="border-4 border-saddleDark bg-parchment px-3 py-2 font-body rounded-md"
		/>
	</label>

	<fieldset class="flex flex-col gap-2">
		<legend class="font-display uppercase text-sm tracking-widest">Who can join?</legend>
		<div class="flex gap-3">
			<label class="flex items-center gap-2 cursor-pointer">
				<input type="radio" bind:group={visibility} value="public" /> Public
			</label>
			<label class="flex items-center gap-2 cursor-pointer">
				<input type="radio" bind:group={visibility} value="private" /> Private (link only)
			</label>
		</div>
	</fieldset>

	<fieldset class="flex flex-col gap-2">
		<legend class="font-display uppercase text-sm tracking-widest">Word language</legend>
		<div class="flex gap-3">
			<label class="flex items-center gap-2 cursor-pointer">
				<input type="radio" bind:group={language} value="en" /> English
			</label>
			<label class="flex items-center gap-2 cursor-pointer">
				<input type="radio" bind:group={language} value="nl" /> Nederlands
			</label>
		</div>
	</fieldset>

	<button type="submit" class="btn-primary self-start" disabled={playerName.trim().length === 0}>
		Open the table
	</button>
</form>
