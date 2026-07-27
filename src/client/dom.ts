import {
  canRematch,
  isMyTurn,
  statusMessage,
  type ClientState,
} from "./state.js";
import type { Language, RoomView, Visibility } from "../shared/models.js";
import { parseRoomId } from "./links.js";

export interface Actions {
  refreshLobby(): void;
  createRoom(visibility: Visibility, language: Language, name: string): void;
  joinRandom(name: string): void;
  joinById(roomId: string, name: string): void;
  guess(letter: string): void;
  rematch(): void;
  leave(): void;
}

const ALPHABET = "abcdefghijklmnopqrstuvwxyz".split("");
const LANGUAGE_LABEL: Record<Language, string> = {
  nl: "🇳🇱 Nederlands",
  en: "🇬🇧 English",
};

/** Render the entire app for the current state and wire interactions. */
export function render(root: HTMLElement, state: ClientState, actions: Actions): void {
  root.innerHTML = "";
  if (state.error) {
    root.appendChild(banner(state.error));
  }
  switch (state.screen) {
    case "saloon":
      root.appendChild(renderSaloon(state, actions));
      break;
    case "waiting":
      root.appendChild(renderWaiting(state, actions));
      break;
    case "playing":
    case "finished":
      root.appendChild(renderTable(state, actions));
      break;
  }
}

function banner(message: string): HTMLElement {
  const el = document.createElement("div");
  el.className = "banner shake";
  el.textContent = message;
  return el;
}

function renderSaloon(state: ClientState, actions: Actions): HTMLElement {
  const panel = el("section", "panel saloon");
  panel.appendChild(heading("The Saloon"));

  const actionsRow = el("div", "primary-actions");
  const randomBtn = button("🎲 Join a Random Table", "btn big", () =>
    actions.joinRandom(playerName()),
  );
  const createBtn = button("🪑 Open a New Table", "btn big gold", () => {
    panel.appendChild(renderCreateForm(actions));
    createBtn.disabled = true;
  });
  actionsRow.append(randomBtn, createBtn);
  panel.appendChild(actionsRow);

  const joinRow = el("form", "join-by-link");
  const input = document.createElement("input");
  input.placeholder = "Paste a table link or code";
  input.className = "link-input";
  const joinBtn = button("Join by Link", "btn", () => {});
  joinBtn.type = "submit";
  joinRow.append(input, joinBtn);
  joinRow.addEventListener("submit", (event) => {
    event.preventDefault();
    const roomId = parseRoomId(input.value);
    if (roomId) {
      actions.joinById(roomId, playerName());
    }
  });
  panel.appendChild(joinRow);

  panel.appendChild(heading("Open Tables"));
  if (state.lobby.length === 0) {
    panel.appendChild(
      note("No public tables yet — open one and wait for a challenger."),
    );
  } else {
    const list = el("div", "room-grid");
    for (const room of state.lobby) {
      const card = el("button", "room-card");
      card.innerHTML = `<span class="room-code">${room.id}</span>
        <span class="room-lang">${LANGUAGE_LABEL[room.language]}</span>
        <span class="room-seats">${room.playerCount}/2 seated</span>`;
      card.addEventListener("click", () => actions.joinById(room.id, playerName()));
      list.appendChild(card);
    }
    panel.appendChild(list);
  }

  panel.appendChild(
    button("↻ Refresh Tables", "btn ghost", () => actions.refreshLobby()),
  );
  return panel;
}

function renderCreateForm(actions: Actions): HTMLElement {
  const form = el("div", "create-form");
  form.appendChild(heading("Deal a New Table"));

  let visibility: Visibility = "public";
  let language: Language = "en";

  form.appendChild(
    toggleRow(
      "Table type",
      [
        ["public", "Public (listed)"],
        ["private", "Private (link only)"],
      ],
      "public",
      (value) => (visibility = value as Visibility),
    ),
  );
  form.appendChild(
    toggleRow(
      "Language",
      [
        ["en", LANGUAGE_LABEL.en],
        ["nl", LANGUAGE_LABEL.nl],
      ],
      "en",
      (value) => (language = value as Language),
    ),
  );
  form.appendChild(
    button("Open the Table", "btn gold", () =>
      actions.createRoom(visibility, language, playerName()),
    ),
  );
  return form;
}

function renderWaiting(state: ClientState, actions: Actions): HTMLElement {
  const room = state.room!;
  const panel = el("section", "panel waiting");
  panel.appendChild(heading("Holding the Table"));
  panel.appendChild(scene(0, room.round?.maxWrongAttempts ?? 6));
  panel.appendChild(note(statusMessage(state)));
  panel.appendChild(languageBadge(room));

  const share = el("div", "share-box");
  const link = document.createElement("input");
  link.readOnly = true;
  link.value = room.url;
  link.className = "link-input";
  const copy = button("📋 Copy Link", "btn", () => {
    void navigator.clipboard?.writeText(room.url);
  });
  share.append(link, copy);
  panel.appendChild(share);

  panel.appendChild(button("🚪 Leave Table", "btn ghost", () => actions.leave()));
  return panel;
}

function renderTable(state: ClientState, actions: Actions): HTMLElement {
  const room = state.room!;
  const round = room.round!;
  const panel = el("section", "panel table");
  if (state.lastGuess === "correct") {
    panel.classList.add("flash-correct");
  } else if (state.lastGuess === "wrong") {
    panel.classList.add("flash-wrong");
  }
  panel.appendChild(languageBadge(room));
  panel.appendChild(scene(round.wrongCount, round.maxWrongAttempts));

  const word = el("div", "word");
  for (const ch of round.masked) {
    const slot = el("span", ch === "_" ? "slot" : "slot filled pop");
    slot.textContent = ch === "_" ? "" : ch.toUpperCase();
    word.appendChild(slot);
  }
  panel.appendChild(word);

  panel.appendChild(note(statusMessage(state)));
  panel.appendChild(wrongLetters(round.wrongLetters));

  if (state.screen === "playing") {
    panel.appendChild(
      keyboard(round.guessedLetters, round.wrongLetters, isMyTurn(state), actions),
    );
  }

  if (canRematch(state)) {
    const resultClass = round.status === "won" ? "result win" : "result loss";
    const result = el("div", resultClass);
    result.textContent =
      round.status === "won"
        ? "🎉 The outlaw walks free!"
        : "💀 The rope wins this round.";
    panel.appendChild(result);
    panel.appendChild(
      button("🔁 Play Again", "btn gold", () => actions.rematch()),
    );
  }

  panel.appendChild(button("🚪 Leave Table", "btn ghost", () => actions.leave()));
  return panel;
}

function keyboard(
  guessed: string[],
  wrong: string[],
  myTurn: boolean,
  actions: Actions,
): HTMLElement {
  const used = new Set([...guessed, ...wrong]);
  const board = el("div", "keyboard");
  for (const letter of ALPHABET) {
    const key = el("button", "key") as HTMLButtonElement;
    key.textContent = letter.toUpperCase();
    if (guessed.includes(letter)) {
      key.classList.add("correct");
    } else if (wrong.includes(letter)) {
      key.classList.add("wrong");
    }
    key.disabled = used.has(letter) || !myTurn;
    key.addEventListener("click", () => actions.guess(letter));
    board.appendChild(key);
  }
  return board;
}

function wrongLetters(wrong: string[]): HTMLElement {
  const el2 = el("div", "wrong-letters");
  el2.textContent = wrong.length
    ? `Misfires: ${wrong.join(" ").toUpperCase()}`
    : "No misfires yet.";
  return el2;
}

function languageBadge(room: RoomView): HTMLElement {
  const badge = el("div", "lang-badge");
  badge.textContent = LANGUAGE_LABEL[room.language];
  return badge;
}

/** Build the western gallows scenes with a Dalton-style outlaw. */
function scene(wrongCount: number, maxWrong: number): HTMLElement {
  const wrap = el("div", "scene");
  const stage = Math.min(wrongCount, 6);
  wrap.innerHTML = `
  <svg viewBox="0 0 260 280" class="gallows" role="img" aria-label="Hangman scene">
    <defs>
      <linearGradient id="sky" x1="0" x2="0" y1="0" y2="1">
        <stop offset="0%" stop-color="#f6c87a"/>
        <stop offset="100%" stop-color="#d98a4b"/>
      </linearGradient>
      <pattern id="stripes" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(20)">
        <rect width="8" height="8" fill="#f4d35e"/>
        <rect width="4" height="8" fill="#2b1c14"/>
      </pattern>
    </defs>
    <rect x="0" y="0" width="260" height="280" fill="url(#sky)" opacity="0.35"/>
    <text x="200" y="48" class="wanted-sign">WANTED</text>
    <rect x="18" y="248" width="180" height="12" class="ground" rx="2"/>
    <g class="dust-motes">
      <circle cx="50" cy="210" r="1.5" class="mote m1"/>
      <circle cx="90" cy="190" r="1" class="mote m2"/>
      <circle cx="160" cy="220" r="1.2" class="mote m3"/>
    </g>
    <g class="sway">
      <rect x="36" y="28" width="14" height="222" class="beam post"/>
      <rect x="36" y="28" width="130" height="14" class="beam cross"/>
      <polygon points="50,42 72,56 50,56" class="brace"/>
      <rect x="152" y="28" width="5" height="36" class="rope"/>
      <g class="outlaw stage-${stage}">
        <!-- hat + head -->
        <ellipse cx="154.5" cy="78" rx="18" ry="16" class="head part p1"/>
        <rect x="140" y="58" width="29" height="12" rx="2" class="hat part p1"/>
        <rect x="135" y="68" width="39" height="6" rx="2" class="hat-brim part p1"/>
        <circle cx="149" cy="76" r="1.5" class="eye part p1"/>
        <circle cx="160" cy="76" r="1.5" class="eye part p1"/>
        <path d="M148 84 Q154.5 88 161 84" class="mustache part p1"/>
        <!-- striped prison body -->
        <rect x="142" y="94" width="25" height="52" rx="4" class="body part p2" fill="url(#stripes)"/>
        <rect x="142" y="116" width="25" height="6" class="belt part p2"/>
        <!-- arms -->
        <line x1="142" y1="104" x2="120" y2="128" class="limb part p3"/>
        <line x1="167" y1="104" x2="189" y2="128" class="limb part p4"/>
        <!-- legs -->
        <line x1="148" y1="146" x2="132" y2="186" class="limb part p5"/>
        <line x1="161" y1="146" x2="177" y2="186" class="limb part p6"/>
        <!-- boots -->
        <ellipse cx="130" cy="188" rx="7" ry="4" class="boot part p5"/>
        <ellipse cx="179" cy="188" rx="7" ry="4" class="boot part p6"/>
      </g>
    </g>
  </svg>`;
  if (stage >= maxWrong) {
    wrap.classList.add("doomed");
  }
  return wrap;
}

// --- small DOM helpers ---

function el(tag: string, className: string): HTMLElement {
  const node = document.createElement(tag);
  node.className = className;
  return node;
}

function heading(text: string): HTMLElement {
  const h = el("h2", "section-title");
  h.textContent = text;
  return h;
}

function note(text: string): HTMLElement {
  const n = el("p", "status");
  n.textContent = text;
  return n;
}

function button(
  label: string,
  className: string,
  onClick: () => void,
): HTMLButtonElement {
  const b = el("button", className) as HTMLButtonElement;
  b.textContent = label;
  b.type = "button";
  b.addEventListener("click", onClick);
  return b;
}

function toggleRow(
  label: string,
  options: Array<[string, string]>,
  initial: string,
  onChange: (value: string) => void,
): HTMLElement {
  const row = el("div", "toggle-row");
  const title = el("span", "toggle-label");
  title.textContent = label;
  row.appendChild(title);
  const group = el("div", "toggle-group");
  for (const [value, text] of options) {
    const opt = button(text, value === initial ? "toggle active" : "toggle", () => {
      for (const child of group.children) {
        child.classList.remove("active");
      }
      opt.classList.add("active");
      onChange(value);
    });
    group.appendChild(opt);
  }
  row.appendChild(group);
  return row;
}

function playerName(): string {
  return "Outlaw";
}
