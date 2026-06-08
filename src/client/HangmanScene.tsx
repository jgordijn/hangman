import type { RoundStatus } from '../shared/models.js';

interface HangmanSceneProps {
  wrongCount: number;
  status: RoundStatus;
}

/**
 * Illustrated western gallows with a Dalton-inspired outlaw. The rope and figure
 * sway gently (ambient motion, task 5.2) and the lanky striped-prison outlaw is
 * revealed part by part as wrong guesses mount (task 5.4). The body parts are
 * keyed so React animates each newly added piece.
 */
export function HangmanScene({ wrongCount, status }: HangmanSceneProps) {
  const show = (stage: number) => wrongCount >= stage;
  const lost = status === 'lost';

  return (
    <svg
      className="scene"
      viewBox="0 0 320 320"
      role="img"
      aria-label={`Gallows with ${wrongCount} of 6 wrong guesses`}
    >
      {/* Ground line */}
      <line x1="20" y1="300" x2="300" y2="300" stroke="#4d2c13" strokeWidth="6" />

      {/* Gallows frame */}
      <g stroke="#4d2c13" strokeWidth="10" strokeLinecap="round">
        <line x1="70" y1="300" x2="70" y2="30" />
        <line x1="70" y1="30" x2="200" y2="30" />
        <line x1="70" y1="70" x2="110" y2="30" />
      </g>

      {/* Swinging signpost */}
      <g className="sign">
        <line x1="250" y1="30" x2="250" y2="55" stroke="#4d2c13" strokeWidth="5" />
        <rect x="214" y="55" width="72" height="26" rx="4" fill="#7a4a23" stroke="#2a1a0d" strokeWidth="3" />
        <text x="250" y="73" textAnchor="middle" fontFamily="Rye, serif" fontSize="13" fill="#f7eedb">
          GULCH
        </text>
      </g>

      {/* Rope + outlaw swing together from the beam */}
      <g className={`sway${lost ? ' heavy' : ''}`}>
        <line x1="200" y1="30" x2="200" y2="70" stroke="#caa15a" strokeWidth="5" />

        {show(1) && (
          <g className="part" key="head">
            {/* Head */}
            <circle cx="200" cy="92" r="22" fill="#f0c89b" stroke="#2a1a0d" strokeWidth="3" />
            {/* Dalton hat */}
            <g stroke="#2a1a0d" strokeWidth="3">
              <rect x="174" y="66" width="52" height="8" rx="3" fill="#1c1c1c" />
              <rect x="184" y="50" width="32" height="20" rx="4" fill="#1c1c1c" />
            </g>
            {/* Eyes + stubble */}
            {lost ? (
              <g stroke="#2a1a0d" strokeWidth="2.5">
                <line x1="190" y1="88" x2="196" y2="94" />
                <line x1="196" y1="88" x2="190" y2="94" />
                <line x1="204" y1="88" x2="210" y2="94" />
                <line x1="210" y1="88" x2="204" y2="94" />
              </g>
            ) : (
              <g fill="#2a1a0d">
                <circle cx="193" cy="90" r="2.6" />
                <circle cx="207" cy="90" r="2.6" />
              </g>
            )}
            <g fill="#5b4636">
              <circle cx="190" cy="104" r="1" />
              <circle cx="198" cy="107" r="1" />
              <circle cx="206" cy="106" r="1" />
              <circle cx="210" cy="102" r="1" />
            </g>
          </g>
        )}

        {show(2) && (
          /* Striped prison torso */
          <g className="part" key="torso">
            <rect x="184" y="114" width="32" height="62" rx="8" fill="#e7c43a" stroke="#2a1a0d" strokeWidth="3" />
            <g stroke="#2a1a0d" strokeWidth="4">
              <line x1="184" y1="128" x2="216" y2="128" />
              <line x1="184" y1="142" x2="216" y2="142" />
              <line x1="184" y1="156" x2="216" y2="156" />
              <line x1="184" y1="170" x2="216" y2="170" />
            </g>
          </g>
        )}

        {show(3) && (
          <line className="part" key="arm-l" x1="186" y1="124" x2="158" y2="150" stroke="#e7c43a" strokeWidth="10" strokeLinecap="round" />
        )}
        {show(4) && (
          <line className="part" key="arm-r" x1="214" y1="124" x2="242" y2="150" stroke="#e7c43a" strokeWidth="10" strokeLinecap="round" />
        )}
        {show(5) && (
          <line className="part" key="leg-l" x1="194" y1="176" x2="180" y2="222" stroke="#3a3a3a" strokeWidth="11" strokeLinecap="round" />
        )}
        {show(6) && (
          <line className="part" key="leg-r" x1="206" y1="176" x2="220" y2="222" stroke="#3a3a3a" strokeWidth="11" strokeLinecap="round" />
        )}
      </g>

      {/* A lonely cactus for company */}
      <g fill="#4f7a4d" stroke="#2a1a0d" strokeWidth="3">
        <rect x="36" y="250" width="14" height="50" rx="7" />
        <rect x="22" y="262" width="12" height="22" rx="6" />
        <rect x="52" y="256" width="12" height="26" rx="6" />
      </g>
    </svg>
  );
}
