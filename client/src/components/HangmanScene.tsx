import type { RoundOutcome } from '@hangman/shared';
import './HangmanScene.css';

interface HangmanSceneProps {
  wrongCount: number;
  outcome: RoundOutcome | null;
}

/** Renders an outlaw part once the wrong-guess count reaches its stage. */
function Part({ stage, wrongCount, children }: {
  stage: number;
  wrongCount: number;
  children: React.ReactNode;
}) {
  if (wrongCount < stage) return null;
  return <g className="scene__part">{children}</g>;
}

const STRIPE = '#2a1a10';
const PRISON = '#e0a91c';
const SKIN = '#f0c79a';

/**
 * Western-comic gallows with a Dalton-inspired outlaw that is drawn limb by
 * limb as wrong guesses accumulate. The rope and figure sway gently for
 * ambient life without obscuring the puzzle state.
 */
export function HangmanScene({ wrongCount, outcome }: HangmanSceneProps) {
  const lost = outcome === 'lost';

  return (
    <svg
      className={`scene${lost ? ' scene--lost' : ''}`}
      viewBox="0 0 300 320"
      role="img"
      aria-label={`Hangman scene with ${wrongCount} of 6 wrong guesses`}
    >
      {/* Ground */}
      <ellipse cx="150" cy="306" rx="150" ry="18" fill="#c9a567" />
      <rect x="0" y="306" width="300" height="14" fill="#b8924f" />

      {/* Drifting dust */}
      <ellipse className="scene__dust" cx="40" cy="298" rx="10" ry="4" fill="#d8b97f" />
      <ellipse className="scene__dust scene__dust--b" cx="70" cy="302" rx="14" ry="5" fill="#d8b97f" />

      {/* Cactus prop */}
      <g fill="#4f7a3a" stroke="#34521f" strokeWidth="2">
        <rect x="26" y="250" width="12" height="56" rx="6" />
        <rect x="14" y="266" width="10" height="22" rx="5" />
        <rect x="40" y="258" width="10" height="26" rx="5" />
      </g>

      {/* Gallows frame */}
      <g stroke="#4a2a16" strokeWidth="10" strokeLinecap="round">
        <line x1="80" y1="306" x2="80" y2="44" />
        <line x1="76" y1="44" x2="210" y2="44" />
        <line x1="80" y1="70" x2="106" y2="44" strokeWidth="7" />
      </g>

      {/* Swinging WANTED sign */}
      <g className="scene__sign">
        <line x1="120" y1="49" x2="120" y2="60" stroke="#2a1a10" strokeWidth="3" />
        <rect x="96" y="60" width="48" height="30" rx="4" fill="#f3e3c0" stroke="#4a2a16" strokeWidth="3" />
        <text x="120" y="74" textAnchor="middle" fontFamily="'Rye', serif" fontSize="9" fill="#a8321f">
          WANTED
        </text>
        <text x="120" y="85" textAnchor="middle" fontFamily="'Rye', serif" fontSize="7" fill="#4a2a16">
          GUESS!
        </text>
      </g>

      {/* Rope + outlaw sway together from the beam */}
      <g className="scene__sway">
        <line x1="205" y1="44" x2="205" y2="92" stroke="#7d5a36" strokeWidth="5" />
        <ellipse cx="205" cy="98" rx="12" ry="9" fill="none" stroke="#7d5a36" strokeWidth="5" />

        {/* 1: head with dark hat */}
        <Part stage={1} wrongCount={wrongCount}>
          <circle cx="205" cy="112" r="16" fill={SKIN} stroke={STRIPE} strokeWidth="2.5" />
          <rect x="186" y="96" width="38" height="7" rx="3" fill={STRIPE} />
          <rect x="193" y="83" width="24" height="16" rx="4" fill={STRIPE} />
          {lost ? (
            <g stroke={STRIPE} strokeWidth="2.5" strokeLinecap="round">
              <line x1="198" y1="108" x2="203" y2="113" />
              <line x1="203" y1="108" x2="198" y2="113" />
              <line x1="208" y1="108" x2="213" y2="113" />
              <line x1="213" y1="108" x2="208" y2="113" />
            </g>
          ) : (
            <g fill={STRIPE}>
              <circle cx="200" cy="111" r="2.2" />
              <circle cx="210" cy="111" r="2.2" />
            </g>
          )}
        </Part>

        {/* 2: striped prison torso */}
        <Part stage={2} wrongCount={wrongCount}>
          <rect x="191" y="128" width="28" height="52" rx="9" fill={PRISON} stroke={STRIPE} strokeWidth="2.5" />
          <g stroke={STRIPE} strokeWidth="4">
            <line x1="191" y1="139" x2="219" y2="139" />
            <line x1="191" y1="150" x2="219" y2="150" />
            <line x1="191" y1="161" x2="219" y2="161" />
            <line x1="191" y1="172" x2="219" y2="172" />
          </g>
        </Part>

        {/* 3: left arm */}
        <Part stage={3} wrongCount={wrongCount}>
          <line x1="192" y1="135" x2="172" y2="162" stroke={PRISON} strokeWidth="9" strokeLinecap="round" />
          <line x1="192" y1="135" x2="172" y2="162" stroke={STRIPE} strokeWidth="2.5" strokeDasharray="4 5" />
        </Part>

        {/* 4: right arm */}
        <Part stage={4} wrongCount={wrongCount}>
          <line x1="218" y1="135" x2="238" y2="162" stroke={PRISON} strokeWidth="9" strokeLinecap="round" />
          <line x1="218" y1="135" x2="238" y2="162" stroke={STRIPE} strokeWidth="2.5" strokeDasharray="4 5" />
        </Part>

        {/* 5: left leg */}
        <Part stage={5} wrongCount={wrongCount}>
          <line x1="200" y1="180" x2="190" y2="222" stroke={STRIPE} strokeWidth="9" strokeLinecap="round" />
          <ellipse cx="187" cy="226" rx="9" ry="5" fill="#4a2a16" />
        </Part>

        {/* 6: right leg — fully hanged */}
        <Part stage={6} wrongCount={wrongCount}>
          <line x1="210" y1="180" x2="220" y2="222" stroke={STRIPE} strokeWidth="9" strokeLinecap="round" />
          <ellipse cx="223" cy="226" rx="9" ry="5" fill="#4a2a16" />
        </Part>
      </g>
    </svg>
  );
}
