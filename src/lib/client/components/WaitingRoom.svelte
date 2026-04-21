<script lang="ts">
	interface Props {
		shareLink: string;
		onLeave: () => void;
	}
	let { shareLink, onLeave }: Props = $props();

	let copied = $state(false);

	async function copy() {
		if (!shareLink) return;
		try {
			await navigator.clipboard.writeText(shareLink);
			copied = true;
			setTimeout(() => (copied = false), 1500);
		} catch {
			copied = false;
		}
	}
</script>

<section class="panel flex flex-col gap-4 text-center" data-testid="waiting-room">
	<h2 class="font-display text-3xl">Waiting for a partner…</h2>
	<p>Share this link with a friend — when they arrive, we deal the cards.</p>

	<div class="flex items-stretch gap-2 justify-center flex-wrap">
		<input
			type="text"
			readonly
			value={shareLink}
			class="flex-1 min-w-[220px] max-w-md border-4 border-saddleDark bg-parchment px-3 py-2 rounded-md font-body"
		/>
		<button type="button" class="btn-primary" onclick={copy} disabled={!shareLink}>
			{copied ? 'Copied!' : 'Copy link'}
		</button>
	</div>

	<button type="button" class="btn-ghost self-center" onclick={onLeave}>Leave table</button>
</section>
