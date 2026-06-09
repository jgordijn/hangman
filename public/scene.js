// The illustrated gallows scene: a western-comic vignette with ambient motion.
// The hanging character is a lanky Dalton-style outlaw in striped prison wear,
// revealed piece by piece as wrong guesses accumulate.

const PART_FOR_WRONG = ['head', 'torso', 'arm-left', 'arm-right', 'leg-left', 'leg-right'];

function outlawParts(wrong, newest, lost = false) {
  const visible = PART_FOR_WRONG.slice(0, wrong);
  const cls = (part) => `outlaw-part${part === newest ? ' part-new' : ''}`;
  // A lost outlaw gets comic X-ed eyes and a frown.
  const face = lost
    ? `
        <g stroke="#2b1d0e" stroke-width="1.5" stroke-linecap="round">
          <line x1="-6.3" y1="48.2" x2="-2.7" y2="51.8"/>
          <line x1="-2.7" y1="48.2" x2="-6.3" y2="51.8"/>
          <line x1="2.7" y1="48.2" x2="6.3" y2="51.8"/>
          <line x1="6.3" y1="48.2" x2="2.7" y2="51.8"/>
        </g>
        <path d="M -4.5 59.5 Q 0 57 4.5 59.5" fill="none" stroke="#2b1d0e" stroke-width="1.8" stroke-linecap="round"/>`
    : `
        <circle cx="-4.5" cy="50" r="1.6" fill="#2b1d0e"/>
        <circle cx="4.5" cy="50" r="1.6" fill="#2b1d0e"/>
        <path d="M -5 58 Q 0 61 5 58" fill="none" stroke="#2b1d0e" stroke-width="1.8" stroke-linecap="round"/>`;
  const parts = {
    head: `
      <g class="${cls('head')}">
        <circle cx="0" cy="52" r="13" fill="#f2c98c" stroke="#2b1d0e" stroke-width="2.5"/>
        ${face}
        <path d="M -8 45 Q 0 41 8 45" fill="none" stroke="#2b1d0e" stroke-width="1.5"/>
        <!-- black outlaw hat -->
        <ellipse cx="0" cy="42" rx="17" ry="4.5" fill="#211709" stroke="#2b1d0e" stroke-width="2"/>
        <path d="M -9 42 Q -9 31 0 31 Q 9 31 9 42 Z" fill="#211709" stroke="#2b1d0e" stroke-width="2"/>
        <rect x="-9" y="38" width="18" height="3.4" fill="#a3320b"/>
      </g>`,
    torso: `
      <g class="${cls('torso')}">
        <path d="M -11 64 L 11 64 L 13 104 L -13 104 Z" fill="url(#stripes)" stroke="#2b1d0e" stroke-width="2.5"/>
        <circle cx="0" cy="72" r="1.8" fill="#2b1d0e"/>
        <circle cx="0" cy="82" r="1.8" fill="#2b1d0e"/>
        <!-- prisoner number patch -->
        <rect x="-8" y="88" width="16" height="9" rx="1.5" fill="#f3e2b8" stroke="#2b1d0e" stroke-width="1.5"/>
        <text x="0" y="95.5" text-anchor="middle" font-size="7" font-weight="bold" fill="#2b1d0e" font-family="Georgia, serif">7</text>
      </g>`,
    'arm-left': `
      <g class="${cls('arm-left')}">
        <path d="M -10 68 Q -22 84 -18 100" fill="none" stroke="url(#stripes)" stroke-width="7"/>
        <path d="M -10 68 Q -22 84 -18 100" fill="none" stroke="#2b1d0e" stroke-width="9" opacity="0.18"/>
        <circle cx="-18" cy="102" r="4" fill="#f2c98c" stroke="#2b1d0e" stroke-width="2"/>
      </g>`,
    'arm-right': `
      <g class="${cls('arm-right')}">
        <path d="M 10 68 Q 22 84 18 100" fill="none" stroke="url(#stripes)" stroke-width="7"/>
        <path d="M 10 68 Q 22 84 18 100" fill="none" stroke="#2b1d0e" stroke-width="9" opacity="0.18"/>
        <circle cx="18" cy="102" r="4" fill="#f2c98c" stroke="#2b1d0e" stroke-width="2"/>
      </g>`,
    'leg-left': `
      <g class="${cls('leg-left')}">
        <path d="M -7 104 Q -10 124 -8 138" fill="none" stroke="url(#stripes)" stroke-width="8"/>
        <path d="M -8 138 l -9 5 l 11 3 Z" fill="#54301a" stroke="#2b1d0e" stroke-width="2"/>
      </g>`,
    'leg-right': `
      <g class="${cls('leg-right')}">
        <path d="M 7 104 Q 10 124 8 138" fill="none" stroke="url(#stripes)" stroke-width="8"/>
        <path d="M 8 138 l 9 5 l -11 3 Z" fill="#54301a" stroke="#2b1d0e" stroke-width="2"/>
      </g>`,
  };
  return visible.map((part) => parts[part]).join('');
}

function freeOutlaw() {
  // The saved outlaw celebrating beside the gallows after a win.
  return `
    <g class="free-outlaw" transform="translate(236 150)">
      <path d="M -10 22 Q -24 6 -20 -6" fill="none" stroke="url(#stripes)" stroke-width="7"/>
      <path d="M 10 22 Q 24 6 20 -6" fill="none" stroke="url(#stripes)" stroke-width="7"/>
      <circle cx="-20" cy="-8" r="4" fill="#f2c98c" stroke="#2b1d0e" stroke-width="2"/>
      <circle cx="20" cy="-8" r="4" fill="#f2c98c" stroke="#2b1d0e" stroke-width="2"/>
      <path d="M -10 18 L 10 18 L 12 50 L -12 50 Z" fill="url(#stripes)" stroke="#2b1d0e" stroke-width="2.5"/>
      <path d="M -6 50 L -7 72 l -8 4 l 10 3 Z" fill="url(#stripes)" stroke="#2b1d0e" stroke-width="2"/>
      <path d="M 6 50 L 7 72 l 8 4 l -10 3 Z" fill="url(#stripes)" stroke="#2b1d0e" stroke-width="2"/>
      <circle cx="0" cy="6" r="12" fill="#f2c98c" stroke="#2b1d0e" stroke-width="2.5"/>
      <circle cx="-4" cy="4" r="1.5" fill="#2b1d0e"/>
      <circle cx="4" cy="4" r="1.5" fill="#2b1d0e"/>
      <path d="M -5 10 Q 0 14 5 10" fill="none" stroke="#2b1d0e" stroke-width="1.8" stroke-linecap="round"/>
      <ellipse cx="0" cy="-4" rx="15" ry="4" fill="#211709" stroke="#2b1d0e" stroke-width="2"/>
      <path d="M -8 -4 Q -8 -14 0 -14 Q 8 -14 8 -4 Z" fill="#211709" stroke="#2b1d0e" stroke-width="2"/>
      <g class="win-stars" fill="#e0a72e" stroke="#2b1d0e" stroke-width="1">
        <path d="M -30 -28 l 2.5 5 5 .8 -3.7 3.6 .9 5 -4.7 -2.4 -4.7 2.4 .9 -5 -3.7 -3.6 5 -.8 Z"/>
        <path d="M 26 -34 l 2.5 5 5 .8 -3.7 3.6 .9 5 -4.7 -2.4 -4.7 2.4 .9 -5 -3.7 -3.6 5 -.8 Z"/>
      </g>
    </g>`;
}

export function renderScene(container, round, { animatePart = false } = {}) {
  const wrong = round?.wrongGuesses ?? 0;
  const outcome = round?.outcome ?? null;
  const newest = animatePart && wrong > 0 ? PART_FOR_WRONG[wrong - 1] : null;
  const won = outcome === 'won';
  const lost = outcome === 'lost';

  container.innerHTML = `
  <svg viewBox="0 0 320 230" role="img" aria-label="Gallows scene, ${wrong} of 6 wrong guesses"
       class="scene-svg ${lost ? 'scene-lost' : ''} ${won ? 'scene-won' : ''}">
    <defs>
      <pattern id="stripes" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(90)">
        <rect width="10" height="10" fill="#e9c545"/>
        <rect width="5" height="10" fill="#2b1d0e"/>
      </pattern>
    </defs>

    <!-- sun -->
    <g class="scene-sun">
      <circle cx="282" cy="34" r="16" fill="#f6d35c" stroke="#2b1d0e" stroke-width="2.5"/>
      <g stroke="#2b1d0e" stroke-width="2">
        <line x1="282" y1="10" x2="282" y2="2"/>
        <line x1="282" y1="58" x2="282" y2="66"/>
        <line x1="258" y1="34" x2="250" y2="34"/>
        <line x1="306" y1="34" x2="314" y2="34"/>
      </g>
    </g>

    <!-- desert floor -->
    <path d="M 0 196 Q 80 188 160 195 Q 240 202 320 194 L 320 230 L 0 230 Z"
          fill="#dab36a" stroke="#2b1d0e" stroke-width="2.5"/>

    <!-- cactus -->
    <g class="scene-cactus" transform="translate(292 168)">
      <path d="M 0 28 L 0 -16 Q 0 -22 6 -22 Q 12 -22 12 -16 L 12 28"
            transform="translate(-6 0)" fill="#2e6e62" stroke="#2b1d0e" stroke-width="2.5"/>
      <path d="M -6 6 Q -16 6 -16 -6" fill="none" stroke="#2b1d0e" stroke-width="2.5"/>
      <path d="M -6 6 Q -15 6 -15 -5" fill="none" stroke="#2e6e62" stroke-width="6"/>
    </g>

    <!-- tumbleweed -->
    <g class="tumbleweed">
      <circle cx="0" cy="0" r="9" fill="none" stroke="#8a6230" stroke-width="2"/>
      <circle cx="0" cy="0" r="5" fill="none" stroke="#8a6230" stroke-width="1.5"/>
      <line x1="-7" y1="-5" x2="7" y2="5" stroke="#8a6230" stroke-width="1.5"/>
      <line x1="-7" y1="5" x2="7" y2="-5" stroke="#8a6230" stroke-width="1.5"/>
    </g>

    <!-- gallows -->
    <g class="gallows">
      <rect x="42" y="192" width="84" height="10" rx="2" fill="#7a4a23" stroke="#2b1d0e" stroke-width="2.5"/>
      <rect x="76" y="34" width="11" height="160" fill="#7a4a23" stroke="#2b1d0e" stroke-width="2.5"/>
      <rect x="76" y="30" width="130" height="11" rx="2" fill="#7a4a23" stroke="#2b1d0e" stroke-width="2.5"/>
      <line x1="87" y1="72" x2="120" y2="41" stroke="#54301a" stroke-width="6"/>
      <line x1="87" y1="72" x2="120" y2="41" stroke="#2b1d0e" stroke-width="8" opacity="0.15"/>
      <!-- wood grain -->
      <g stroke="#54301a" stroke-width="1.2" opacity="0.6">
        <line x1="80" y1="60" x2="80" y2="100"/>
        <line x1="83" y1="120" x2="83" y2="170"/>
        <line x1="110" y1="34" x2="150" y2="34"/>
      </g>
      <!-- swinging WANTED sign on the post -->
      <g class="wanted-sign">
        <line x1="0" y1="0" x2="0" y2="8" stroke="#2b1d0e" stroke-width="1.5"/>
        <rect x="-22" y="8" width="44" height="26" rx="2" fill="#f3e2b8" stroke="#2b1d0e" stroke-width="2"/>
        <text x="0" y="20" text-anchor="middle" font-size="8" font-weight="bold" fill="#a3320b" font-family="Georgia, serif">WANTED</text>
        <text x="0" y="29" text-anchor="middle" font-size="6" fill="#2b1d0e" font-family="Georgia, serif">A WORD</text>
      </g>
    </g>

    <!-- the hanging group sways as one so the outlaw stays readable -->
    <g class="hanging-group">
      ${
        lost
          ? `
      <!-- the rope stays tied to the beam: it stretches while the body drops -->
      <g class="rope-drop"><line x1="0" y1="0" x2="0" y2="47" stroke="#8a6230" stroke-width="4"/></g>
      <g transform="translate(0 13)">
        <g class="body-drop">
          <ellipse cx="0" cy="38" rx="7" ry="6" fill="none" stroke="#8a6230" stroke-width="4"/>
          <g class="outlaw">${outlawParts(wrong, newest, true)}</g>
        </g>
      </g>`
          : `
      <line x1="0" y1="0" x2="0" y2="34" stroke="#8a6230" stroke-width="4"/>
      <ellipse cx="0" cy="38" rx="7" ry="6" fill="none" stroke="#8a6230" stroke-width="4"/>
      ${won ? '' : `<g class="outlaw">${outlawParts(wrong, newest)}</g>`}`
      }
    </g>

    ${won ? freeOutlaw() : ''}

    <!-- drifting dust motes -->
    <g class="dust" fill="#b08d52" opacity="0.7">
      <circle class="dust-1" cx="50" cy="178" r="2"/>
      <circle class="dust-2" cx="190" cy="186" r="1.6"/>
      <circle class="dust-3" cx="260" cy="180" r="2.2"/>
    </g>
  </svg>`;
}
