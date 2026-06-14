# OpenSpec Review — `add-multiplayer-web-hangman`

_Reviewed: 2026-06-14 · Branch: `main` · Change: `openspec/changes/add-multiplayer-web-hangman`_

Artifacts reviewed: `proposal.md`, `design.md`, `tasks.md`, and four capability specs
(`room-based-multiplayer`, `bilingual-word-selection`, `cartoon-game-presentation`,
`hostable-web-deployment`).

---

## TL;DR

This is a coherent, well-structured first draft with clean capability decomposition and a
realistic set of decisions for a greenfield demo game. There are **two material internal
inconsistencies** that should be resolved before implementation starts, plus a cluster of
**underspecified game rules** and **untestable visual requirements**. Format-wise the specs
are valid OpenSpec (`## ADDED Requirements` → `### Requirement:` with `SHALL` →
`#### Scenario:` with `WHEN/THEN`).

Priority breakdown: **3 must-fix**, **~8 should-fix**, **~6 nice-to-fix**.

---

## Strengths

- **Clean capability split.** The four capabilities map cleanly to the proposal's New
  Capabilities and don't overlap. Each requirement carries at least one scenario.
- **Good Goals/Non-Goals discipline.** `design.md` explicitly rules out accounts, P2P,
  >2 players, competitive modes, and native clients — keeping scope demo-sized.
- **Real edge cases are captured.** Full-room rejection, "no public rooms available" on
  random join, removal of started/full rooms from the lobby, and in-memory-loss-on-restart
  are all acknowledged.
- **Decisions are justified with alternatives.** Server-authoritative state, explicit room
  model, curated static word lists, and in-memory state each list rationale + rejected
  alternatives.
- **Open Questions are honest** — display names vs codes, reconnect tolerance, rematch
  mutability, and theme-copy strength are genuinely the right unknowns to surface.

---

## Inconsistencies / Contradictions (must address)

### 1. Cooperative framing vs. enforced alternating turns — **highest priority**

The artifacts describe the game two incompatible ways:

| Source | Framing |
| --- | --- |
| `proposal.md` | "Two-player **cooperative** gameplay … shared outcome in real time" |
| `design.md` Goals | "realtime two-player **co-op**" |
| `design.md` Non-Goals | "**Competitive or adversarial** game modes" (excluded) |
| `room-based-multiplayer` spec | "Guessing **alternates** … only the active player can submit … **out-of-turn guess is rejected**" |
| `tasks.md` 3.6 | "Enforce **alternating turns** … turn passes after each valid guess" |

Rejecting an out-of-turn guess and tracking "whose turn it is" is a turn-gate. A player who
already sees the answer must wait — which reads as a competitive turn-taking mechanic and
sits awkwardly next to the "cooperative" label and the "no competitive/adversarial modes"
Non-Goal. The word **"cooperative" is also never operationally defined** (shared control?
shared score? no individual blame?), so the requirement can't be validated as written.

Note this is a defensible design — co-op-but-turn-ordered games (Pandemic, Hanabi) use turn
order precisely to prevent one player dominating. The problem is the **documentation never
says that's the intent**. Pick one and align all four artifacts:

- **Option A — free-form co-op:** either player may guess at any time; first valid
  non-duplicate guess updates shared state. Remove the alternating-turns requirement, the
  out-of-turn scenario, and task 3.6.
- **Option B — turn-based co-op (recommended if turns are wanted):** keep alternating turns
  but reframe the product as *"turn-based / alternating-turn cooperative"* in `proposal.md`
  and `design.md`, define "cooperative" (win/lose together, no individual scoring), and
  clarify the Non-Goal so alternating turns ≠ competitive.

### 2. Terminology drift: `saloon`/`table` vs `lobby`/`room`

- `proposal.md` and `design.md` use **lobby** and **room**.
- `tasks.md` 4.6 and the `room-based-multiplayer` spec use **saloon** and **table**
  ("leave a table and return to the saloon").

These are the same domain concepts under two names, never mapped. This creates real friction
between backend models (`room`/`lobby` per `design.md` Decision 3) and spec/UI language.
**Fix:** either declare the mapping explicitly once (`saloon = lobby`, `table = room`) or
standardize on a single vocabulary across all artifacts. If the western theme is intentional,
commit to it consistently rather than leaving it implicit.

### 3. Proposal "What Changes" omits scoped features

Two features appear in tasks + specs but not in `proposal.md`'s What Changes:

- **Leave-table / return-to-saloon action** (`tasks.md` 4.6, `room-based-multiplayer` spec).
  The proposal only mentions "replay flow without leaving the room," not a deliberate leave
  action.
- **Dalton-inspired outlaw character** (`tasks.md` 5.4, `cartoon-game-presentation` spec).
  The proposal only says "Western comic-inspired presentation."

Also a softer drift: the capability is named **`cartoon-game-presentation`** while the
proposal/specs describe it as "**Western comic-inspired**." **Fix:** add these to What
Changes (or drop them from specs if out of scope) and align the capability name with its
description.

---

## Gaps / Missing Requirements (should address)

### Game rules (these are fundamental and currently unspecified)

- **Wrong-attempt limit.** "Hangman" is assumed but no max-wrong count is stated; the
  animated failure-state in `cartoon-game-presentation` depends on it.
- **Win/loss conditions.** "win/loss detection" is named but never defined at scenario level
  (word completed = win; attempts exhausted = loss).
- **Word display format.** Underscores/blanks/letter-count is never specified — core to the
  UI and to the "reveal" animation.
- **Duplicate / invalid guess handling.** `tasks.md` 3.4 lists it but no spec scenario
  defines behavior (rejected silently? "already guessed" feedback? does it consume a turn or
  count as a strike?).
- **Do wrong guesses pass the turn?** The spec says "turn passes after a valid non-duplicate
  guess," implicitly implying wrong guesses may *not* pass the turn — an unstated design
  decision that must be made explicit (if turns are kept).
- **First-turn selection.** Who guesses first in a new round (host / guest / random)?
- **Round-start trigger.** Does the game begin automatically when the 2nd player joins, or
  does the host start it manually?

### Multiplayer lifecycle

- **Disconnect / mid-game abandonment.** No requirement for what happens when one player
  leaves or drops mid-round (other player wins? room destroyed? grace period?).
- **Reconnect tolerance.** Only an Open Question in `design.md`; no spec/task. For a
  2-player state-locked realtime game a single refresh could orphan/lock the session — this
  needs a first-class requirement, e.g. an N-second reconnect window.
- **Abandoned-room cleanup.** With in-memory, stateless-across-restarts state, there's no
  rule for expiring idle/orphaned rooms; they can clog the lobby and leak memory.
- **Direct-link URL structure / room-ID design.** Not defined (`/r/{id}`?). For private
  rooms, ID guessability/enumeration is a discoverability-and-privacy concern worth a note.
- **Random-join selection rule.** "assigns one eligible room" — which one (oldest? random?).
- **Private-room semantics.** Can a private room later become public? Is its link still
  shareable? Unstated.
- **Link-sharing UX.** Spec guarantees a URL exists; nothing covers how it's surfaced
  (copy button / visible URL / QR), though `tasks.md` 4.3 hints at "link sharing."

### Word lists

- No definition of "common words," no min/max length, no source. "Avoid malformed/unsuitable
  entries" lacks objective criteria.

### Non-functional / technical

- **No transport protocol chosen.** `design.md` claims "real-time push" but never decides
  WebSocket vs SSE vs polling. This blocks implementing every realtime scenario and writing
  deterministic sync tests — recommend deciding now (WebSocket is the natural fit).
- **"Real time" / "immediately" is unquantified.** Add a latency budget (e.g. updates visible
  within ~200 ms under normal conditions) so the sync scenarios become testable.
- **Browser compatibility** and JS-disabled behavior are unspecified.
- **In-memory scaling** (max concurrent rooms, graceful degradation) is noted as a risk but
  not turned into a requirement or accepted constraint.

---

## Testability Issues

- **Subjective visual requirements aren't testable.** "Western comic-inspired,"
  "Dalton-style outlaw," "gentle motion," "playful cartoon silhouette," "visually
  expressive," and "ambient motion does not block readability" can't be asserted by automated
  tests as written. Mitigations:
  - Add a style guide / reference images as acceptance criteria, **and/or**
  - Make them DOM-assertable — require specific hooks (e.g. an outlaw element/SVG container,
    an ambient-animation class, themed room-card markup) so integration tests can verify
    presence and that game-state text stays static/legible during animation.
- **"Immediately/real time"** needs the latency bound above to be a pass/fail criterion.
- **Multiplayer interactions lack scenarios** for concurrent random-join races, simultaneous
  guesses, and mid-game disconnect. Testing "no public rooms available" also needs a
  deterministic way to drive all rooms to full/occupied.
- **No multiplayer test-harness expectation** (simulating two synchronized clients, a
  deterministic clock for latency assertions) is mentioned — worth flagging given the
  realtime claims and the project's 100%-coverage / TDD standard.

---

## Prioritized Recommendations

### 🔴 Must-fix (block implementation)
1. Resolve **cooperative vs. alternating-turns** — pick a model and align `proposal.md`,
   `design.md` Goals/Non-Goals, `room-based-multiplayer` spec, and `tasks.md` 3.6.
2. Standardize **saloon/table vs lobby/room** (declare the mapping or unify the vocabulary).
3. Choose a **transport protocol** and record it in `design.md` Decisions.

### 🟡 Should-fix (completeness)
4. Define core game rules: **wrong-attempt limit, win/loss conditions, word display format,
   duplicate/invalid-guess handling, whether wrong guesses pass the turn, first-turn rule,
   round-start trigger.**
5. Add **disconnect / mid-game abandonment** scenarios.
6. Promote **reconnect tolerance** from Open Question to a requirement.
7. Add **abandoned-room cleanup / timeout** requirement.
8. Specify **word-list criteria** (common-word definition, length bounds, source).
9. Add a **latency budget** to `hostable-web-deployment`.
10. Sync `proposal.md` **What Changes** with leave-table and Dalton-outlaw; align the
    `cartoon-game-presentation` capability name with its "western comic" description.
11. Resolve the **rematch can change visibility** Open Question (only language preservation
    is currently specified).

### 🟢 Nice-to-fix (quality)
12. Add **measurable / DOM-assertable criteria** to the visual specs (or a style guide).
13. Define the **direct-link URL structure** and note private-room ID guessability.
14. Specify the **random-join selection rule** and **link-sharing UX**.
15. Add **browser-compatibility** and **JS-disabled** notes.
16. Add an **empty-lobby** UI scenario.
17. Note potential **IP/trademark consideration** for the "Dalton" (Lucky Luke) styling on a
    publicly shared demo.

---

## Format Note

The specs **do** conform to OpenSpec structure (`## ADDED Requirements`, `### Requirement:`
with `SHALL`, `#### Scenario:` with `WHEN`/`THEN`). Each requirement has at least one
scenario. The gaps above are about *content depth and consistency*, not format compliance.
