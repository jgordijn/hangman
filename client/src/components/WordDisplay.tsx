interface WordDisplayProps {
  masked: (string | null)[];
  revealedWord: string | null;
}

/**
 * Shows the puzzle slots. While playing, unguessed letters stay blank. When the
 * round is over the full word is revealed with any never-guessed letters
 * highlighted so the outcome is clear.
 */
export function WordDisplay({ masked, revealedWord }: WordDisplayProps) {
  const letters = revealedWord ? [...revealedWord] : masked;

  return (
    <div className="word" aria-label="Puzzle word">
      {letters.map((char, i) => {
        const visible = revealedWord ? char : masked[i];
        const missed = revealedWord !== null && masked[i] === null;
        const className = ['slot'];
        if (visible) className.push('slot--filled');
        if (missed) className.push('slot--missed');
        return (
          <span key={i} className={className.join(' ')}>
            {visible ?? ''}
          </span>
        );
      })}
    </div>
  );
}
