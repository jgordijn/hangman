<script lang="ts">
	import { MAX_WRONG_ATTEMPTS } from '$lib/shared/models';

	interface Props {
		wrongAttempts: number;
		shake?: boolean;
	}
	let { wrongAttempts, shake = false }: Props = $props();

	// Each "stage" unlocks one body part of the Dalton-inspired outlaw.
	// Stage 0 = fresh gallows; stage MAX = full outlaw on the rope.
	const stage = $derived(Math.min(wrongAttempts, MAX_WRONG_ATTEMPTS));
</script>

<div
	class="relative mx-auto w-64 h-72 select-none"
	class:animate-wrongShake={shake}
	data-testid="hangman-scene"
	data-stage={stage}
>
	<!-- Dusty ground line -->
	<div class="absolute bottom-2 inset-x-4 h-1 bg-saddleDark rounded-full"></div>

	<!-- Gallows structure (animated sway) -->
	<svg
		viewBox="0 0 240 280"
		class="absolute inset-0 w-full h-full origin-top animate-sway text-saddleDark"
	>
		<!-- Base -->
		<rect x="30" y="252" width="120" height="10" fill="currentColor" />
		<!-- Upright -->
		<rect x="62" y="20" width="12" height="240" fill="currentColor" />
		<!-- Crossbeam -->
		<rect x="62" y="20" width="140" height="12" fill="currentColor" />
		<!-- Diagonal support -->
		<rect
			x="62"
			y="30"
			width="10"
			height="40"
			transform="rotate(-45 62 30)"
			fill="currentColor"
		/>
		<!-- Rope -->
		<rect x="176" y="32" width="4" height="36" fill="#4a2e19" />

		<!-- Outlaw body parts unlocked per miss -->
		<!-- head (stage 1) -->
		{#if stage >= 1}
			<circle
				cx="178"
				cy="86"
				r="18"
				fill="#f2d2a2"
				stroke="currentColor"
				stroke-width="3"
				class="animate-reveal"
			/>
			<!-- Dark hat -->
			<path
				d="M158 76 L198 76 L208 72 L150 72 Z M162 72 L194 72 L194 62 L162 62 Z"
				fill="#1a1a1a"
				class="animate-reveal"
			/>
			<!-- Eyes -->
			<circle cx="172" cy="85" r="1.8" fill="#1a1a1a" />
			<circle cx="184" cy="85" r="1.8" fill="#1a1a1a" />
			<!-- Grumpy mouth -->
			<path d="M170 96 Q178 92 186 96" stroke="#1a1a1a" stroke-width="2" fill="none" />
		{/if}
		<!-- torso with prison stripes (stage 2) -->
		{#if stage >= 2}
			<g class="animate-reveal">
				<rect x="164" y="104" width="28" height="60" fill="#f2c94c" />
				<rect x="164" y="112" width="28" height="4" fill="#1a1a1a" />
				<rect x="164" y="124" width="28" height="4" fill="#1a1a1a" />
				<rect x="164" y="136" width="28" height="4" fill="#1a1a1a" />
				<rect x="164" y="148" width="28" height="4" fill="#1a1a1a" />
				<rect x="164" y="160" width="28" height="4" fill="#1a1a1a" />
			</g>
		{/if}
		<!-- Left arm (stage 3) -->
		{#if stage >= 3}
			<rect
				x="148"
				y="110"
				width="18"
				height="6"
				transform="rotate(25 148 110)"
				fill="#f2c94c"
				stroke="#1a1a1a"
				stroke-width="1"
				class="animate-reveal"
			/>
		{/if}
		<!-- Right arm (stage 4) -->
		{#if stage >= 4}
			<rect
				x="190"
				y="110"
				width="18"
				height="6"
				transform="rotate(-25 208 110)"
				fill="#f2c94c"
				stroke="#1a1a1a"
				stroke-width="1"
				class="animate-reveal"
			/>
		{/if}
		<!-- Left leg + boot (stage 5) -->
		{#if stage >= 5}
			<g class="animate-reveal">
				<rect x="166" y="164" width="8" height="40" fill="#f2c94c" />
				<rect x="166" y="172" width="8" height="3" fill="#1a1a1a" />
				<rect x="166" y="182" width="8" height="3" fill="#1a1a1a" />
				<rect x="162" y="204" width="14" height="8" fill="#3d1f10" />
			</g>
		{/if}
		<!-- Right leg + boot (stage 6: fully lost) -->
		{#if stage >= 6}
			<g class="animate-reveal">
				<rect x="182" y="164" width="8" height="40" fill="#f2c94c" />
				<rect x="182" y="172" width="8" height="3" fill="#1a1a1a" />
				<rect x="182" y="182" width="8" height="3" fill="#1a1a1a" />
				<rect x="180" y="204" width="14" height="8" fill="#3d1f10" />
			</g>
		{/if}
	</svg>
</div>
