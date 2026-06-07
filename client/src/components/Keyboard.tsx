import { useEffect } from 'react';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

interface KeyboardProps {
  guessedLetters: string[];
  wrongLetters: string[];
  disabled: boolean;
  onGuess: (letter: string) => void;
}

export function Keyboard({ guessedLetters, wrongLetters, disabled, onGuess }: KeyboardProps) {
  const guessed = new Set(guessedLetters);
  const wrong = new Set(wrongLetters);

  useEffect(() => {
    if (disabled) return;
    const handler = (event: KeyboardEvent) => {
      const letter = event.key.toUpperCase();
      if (/^[A-Z]$/.test(letter) && !guessed.has(letter)) {
        onGuess(letter);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [disabled, guessedLetters, onGuess]);

  return (
    <div className="keyboard" role="group" aria-label="Letter keys">
      {ALPHABET.map((letter) => {
        const isGuessed = guessed.has(letter);
        const className = ['key'];
        if (isGuessed) className.push(wrong.has(letter) ? 'key--miss' : 'key--hit');
        return (
          <button
            key={letter}
            type="button"
            className={className.join(' ')}
            disabled={disabled || isGuessed}
            onClick={() => onGuess(letter)}
          >
            {letter}
          </button>
        );
      })}
    </div>
  );
}
