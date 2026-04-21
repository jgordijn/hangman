<script lang="ts">
	import type { RoomSummary } from '$lib/shared/models';

	interface Props {
		room: RoomSummary;
		onJoin: (roomId: string) => void;
	}
	let { room, onJoin }: Props = $props();
</script>

<article class="room-card">
	<div class="flex flex-col gap-2">
		<h3 class="font-display text-xl text-saddleDark">Table #{room.id.slice(0, 6)}</h3>
		<div class="flex items-center gap-2 flex-wrap">
			<span class="badge">
				{room.playerCount}/2 partners
			</span>
			<span class="badge-lang">{room.language === 'en' ? '🇬🇧 English' : '🇳🇱 Nederlands'}</span>
		</div>
	</div>
	<button type="button" class="btn-primary" onclick={() => onJoin(room.id)}>
		Sit&nbsp;at&nbsp;table
	</button>
</article>
