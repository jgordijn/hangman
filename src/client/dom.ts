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
const LANGUAGE_LABEL: Record<Language, string> = { nl: "🇳🇱 Nederlands", en: "🇬🇧 English" };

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
    panel.appendChild(note("No public tables yet — open one and wait for a challenger."));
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

  panel.appendChild(button("↻ Refresh Tables", "btn ghost", () => actions.refreshLobby()));
  return panel;
}

function renderCreateForm(actions: Actions): HTMLElement {
  const form = el("div", "create-form");
  form.appendChild(heading("Deal a New Table"));

  let visibility: Visibility = "public";
  let language: Language = "en";

  form.appendChild(
    toggleRow("Table type", [
      ["public", "Public (listed)"],
      ["private", "Private (link only)"],
    ], "public", (value) => (visibility = value as Visibility)),
  );
  form.appendChild(
    toggleRow("Language", [
      ["en", LANGUAGE_LABEL.en],
      ["nl", LANGUAGE_LABEL.nl],
    ], "en", (value) => (language = value as Language)),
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
    panel.appendChild(keyboard(round.guessedLetters, round.wrongLetters, isMyTurn(state), actions));
  }

  if (canRematch(state)) {
    const resultClass = round.status === "won" ? "result win" : "result loss";
    const result = el("div", resultClass);
    result.textContent = round.status === "won" ? "🎉 The outlaw walks free!" : "💀 The rope wins this round.";
    panel.appendChild(result);
    panel.appendChild(button("🔁 Play Again", "btn gold", () => actions.rematch()));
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
  el2.textContent = wrong.length ? `Misfires: ${wrong.join(" ").toUpperCase()}` : "No misfires yet.";
  return el2;
}

function languageBadge(room: RoomView): HTMLElement {
  const badge = el("div", "lang-badge");
  badge.textContent = LANGUAGE_LABEL[room.language];
  return badge;
}

/** Build the western gallows scene with the Dalton-style outlaw. */
function scene(wrongCount: number, maxWrong: number): HTMLElement {
  const wrap = el("div", "scene");
  const stage = Math.min(wrongCount, 6);
  wrap.innerHTML = `
  <svg viewBox="0 0 240 260" class="gallows" role="img" aria-label="Hangman scene">
    <rect x="10" y="240" width="180" height="10" class="ground" />
    <g class="sway">
      <rect x="30" y="20" width="12" height="225" class="beam" />
      <rect x="30" y="20" width="120" height="12" class="beam" />
      <rect x="138" y="20" width="6" height="30" class="rope" />
      <g class="outlaw stage-${stage}">
        <circle cx="141" cy="68" r="16" class="head part p1" />
        <rect x="133" y="50" width="16" height="10" class="hat-brim part p1" />
        <rect x="135" y="38" width="12" height="14" class="hat part p1" />
        <rect x="131" y="84" width="20" height="48" class="body part p2" />
        <line x1="131" y1="92" x2="112" y2="116" class="limb part p3" />
        <line x1="151" y1="92" x2="170" y2="116" class="limb part p4" />
        <line x1="136" y1="132" x2="120" y2="168" class="limb part p5" />
        <line x1="146" y1="132" x2="162" y2="168" class="limb part p6" />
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

function button(label: string, className: string, onClick: () => void): HTMLButtonElement {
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
