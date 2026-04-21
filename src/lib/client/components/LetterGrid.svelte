<script lang="ts">
	import type { LetterKey } from '$lib/client/room-view';

	interface Props {
		alphabet: LetterKey[];
		disabled: boolean;
		onGuess: (letter: string) => void;
	}
	let { alphabet, disabled, onGuess }: Props = $props();
</script>

<div
	class="grid grid-cols-7 sm:grid-cols-9 md:grid-cols-13 gap-2"
	data-testid="letter-grid"
	aria-label="Guess a letter"
>
	{#each alphabet as key (key.letter)}
		{@const isDisabled = disabled || key.guessed}
		<button
			type="button"
			aria-label={`Guess ${key.letter}`}
			class:bg-sage={key.guessed && key.correct}
			class:text-parchment={key.guessed && key.correct}
			class:bg-rust={key.guessed && !key.correct}
			class:bg-parchment={!key.guessed}
			class:opacity-70={key.guessed && !key.correct}
			disabled={isDisabled}
			class="aspect-square w-full rounded-md border-4 border-saddleDark font-display text-xl
				shadow-button hover:shadow-buttonHover hover:-translate-y-0.5 transition-transform
				disabled:hover:translate-y-0 disabled:hover:shadow-button disabled:cursor-not-allowed"
			onclick={() => onGuess(key.letter)}
		>
			{key.letter.toUpperCase()}
		</button>
	{/each}
</div>
