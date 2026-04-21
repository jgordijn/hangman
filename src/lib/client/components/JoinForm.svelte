<script lang="ts">
	interface Props {
		onJoin: (name: string) => void;
		label: string;
		cta: string;
		defaultName?: string;
	}
	let { onJoin, label, cta, defaultName = '' }: Props = $props();
	let name = $state(defaultName);

	function submit(event: Event) {
		event.preventDefault();
		const trimmed = name.trim();
		if (!trimmed) return;
		onJoin(trimmed);
	}
</script>

<form class="panel flex flex-col gap-3" onsubmit={submit}>
	<h2 class="font-display text-2xl">{label}</h2>
	<label class="flex flex-col gap-1">
		<span class="font-display uppercase text-sm tracking-widest">Your name</span>
		<input
			bind:value={name}
			type="text"
			required
			minlength="1"
			maxlength="20"
			placeholder="Averell"
			class="border-4 border-saddleDark bg-parchment px-3 py-2 font-body rounded-md"
		/>
	</label>
	<button type="submit" class="btn-primary self-start" disabled={name.trim().length === 0}>
		{cta}
	</button>
</form>
