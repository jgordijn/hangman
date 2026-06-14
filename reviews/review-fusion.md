# Review: `add-multiplayer-web-hangman` OpenSpec change

**Date:** 2026-06-14
**Reviewer:** Ada
**Scope:** `openspec/changes/add-multiplayer-web-hangman/` on the main branch (proposal.md, design.md, tasks.md, and the four capability specs). `.worktrees/` was deliberately excluded.

---

## Verdict

The change is **structurally sound but not yet implementation-ready**. The OpenSpec scaffolding is correct (proper `changes/<name>/specs/<capability>/spec.md` layout, `## ADDED Requirements` deltas, Requirement/Scenario nesting, decisions-with-alternatives in `design.md`, and a real Non-Goals section). The product vision is coherent and the four-capability decomposition is reasonable.

However, the **core game model is ambiguous**, several **multiplayer lifecycle and edge cases are unspecified**, a number of **scenarios are not testable as written**, and **terminology has drifted**. These should be resolved before the proposal is approved for build.

Priority order: (1) pin down the game model, (2) add lifecycle/edge-case requirements, (3) make subjective scenarios testable, (4) fix terminology, (5) close task/spec traceability gaps.

---

## 1. Internal consistency — the co-op vs. alternating-turns tension

This is the most important issue.

- `proposal.md` and `cartoon-game-presentation` describe **"cooperative gameplay"** and a **"shared game outcome"**.
- `room-based-multiplayer` simultaneously requires **"Cooperative gameplay is synchronized for both players"** (one shared word, shared wrong-attempt count, shared status) **and** **"Guessing alternates between the two players"** (out-of-turn guesses rejected; "indicates whose turn is active").

These are *reconcilable* — but only if the spec states explicitly that turns are a **pacing/fairness mechanism over a single shared fate** (one word, one shared strike pool, both players win or lose together, no per-player score). As written, a reader cannot tell whether this is:

1. **Co-op, shared fate** (turns just decide who types next) — most consistent with the current text;
2. **Competitive race** (each guesses toward winning individually) — contradicts the "shared outcome" language;
3. **Word-setter vs. guesser** (classic hangman) — directly **conflicts** with `bilingual-word-selection`, which has the *system* pick the word, leaving no human word-setter.

**Recommendation:** Add a single canonical **"Game Model"** section to `design.md` (and reference it from `room-based-multiplayer`) that nails down: who supplies the word (the system), whether the board and strikes are shared (yes), what a "turn" governs (input order only), and the exact shared win/loss conditions. Then either keep "cooperative" and frame turns explicitly as pacing, or drop the word "cooperative" if any competition is actually intended.

---

## 2. Missing functional rules and edge cases

### 2.1 Core hangman constants are undefined
There is **no maximum-wrong-attempts value** anywhere. `cartoon-game-presentation` references advancing "the hangman failure state" but never says how many stages exist or when loss triggers. Hangman is *defined* by this number.

Also unspecified: whole-word guesses vs. letter-only; case sensitivity; diacritics/accents (relevant to Dutch — e.g. `ë`, the `ij` digraph); whether spaces/hyphens are pre-revealed; whether a repeated correct guess still consumes a turn; what counts as invalid input.

**Recommendation:** Add a "Game Rules" requirement with explicit constants (e.g. `maxWrongAttempts = 6`), an allowed-guess definition, normalization rules per language, and turn-advancement rules. `bilingual-word-selection` already says invalid entries are excluded but says nothing about *input* normalization — add input-side scenarios (case-insensitive match, accent handling, separators pre-revealed).

### 2.2 Connection lifecycle is missing
`room-based-multiplayer` covers an explicit "leave table" action but is silent on **involuntary disconnects, page refresh, and reconnection**. The `design.md` Open Questions even flag "how much reconnect tolerance" — so this is a known, unresolved gap that should become a requirement, not a question.

Needs requirements for: tab close / network drop vs. deliberate leave; reconnect grace period and seat reclamation (session identity source); what the remaining player sees; whether an active round pauses or forfeits; disconnect during one's own turn.

### 2.3 In-memory room cleanup / TTL is missing
`design.md` chooses in-memory, single-instance state and acknowledges loss on restart — good. But there is **no eviction policy**: idle/empty/finished room TTL, max concurrent rooms, cleanup cadence. Without it, in-memory rooms leak. Add a "Room cleanup" requirement plus an explicit room-lifecycle state enumeration (`waiting → playing → finished → expired`) — `design.md` lists three statuses but never an expired/cleanup terminal state.

### 2.4 Room ID generation is unspecified
Direct links and random join depend on room identifiers, but charset, length, case sensitivity, guessability, and **collision handling/retry** are undefined. Add a "Unique room codes" requirement with a collision-retry scenario.

### 2.5 Concurrency of guesses
Even with alternating turns, races occur at turn boundaries and with stale clients. The design is server-authoritative (good), but no scenario states ordering/idempotency. Add: reject non-current-player guesses (partially covered), ignore stale/duplicate guesses, apply at most one transition per tick, broadcast one resulting state.

### 2.6 Security / abuse and answer secrecy
No requirements for: rate-limiting room creation and guesses, input validation/sanitization (and escaping any player-visible names), oversized payloads, or — critically — **not leaking the hidden word to clients before the round ends**. For a hangman game the answer must stay server-side; this deserves an explicit requirement.

### 2.7 Player cardinality at the edges
Two-player limit is stated, but behavior for a **third joiner on a full room via direct link** is only partially covered ("informs the player that the room is unavailable"). Confirm there are no spectators and no solo mode, and state it as a non-goal.

---

## 3. Vague / untestable non-functional requirements

### 3.1 Presentation scenarios are subjective
`cartoon-game-presentation` contains scenarios that assert feelings rather than observable behavior: "interface uses themed visual elements," "props show gentle motion," "reads visually as a Dalton-style outlaw," "feel like part of the game world." These cannot be verified by a test.

**Recommendation:** Either (a) convert to observable criteria (e.g. "a wrong guess advances the gallows by exactly one stage within X ms"; "guess feedback does not block the next valid action"; "respects `prefers-reduced-motion`"), or (b) explicitly mark the aesthetic direction as **non-gating design guidance** and keep specs behavioral. Keep the readable-during-animation requirement, which *is* testable in spirit and ties to accessibility.

### 3.2 Accessibility is absent
No requirements for keyboard-only play, screen-reader/ARIA live updates of guess outcomes, focus management, color contrast, not encoding strike count by colour alone, reduced motion, or touch/mobile. For a browser game this should be first-class. Add an "Accessible gameplay" requirement.

### 3.3 No tech stack or NFR baselines
`design.md` intentionally stays implementation-agnostic, which is acceptable, but it should at least constrain: realtime transport (push, e.g. WebSocket/SSE) vs. polling (polling is explicitly rejected — good, so name the alternative as a constraint), a guess→update latency budget, and target concurrent rooms. Without *any* baseline, "real-time" and "responsive" are unverifiable.

### 3.4 "Bilingual" scope is ambiguous
`bilingual-word-selection` covers **word-list language only**, but the proposal's "bilingual game" framing could imply **UI localization** and **keyboard/alphabet**. State explicitly that UI chrome is *not* localized (or add a separate capability if it is), and separate three axes: word language, UI language, alphabet shown.

### 3.5 Deployment is under-specified
`hostable-web-deployment` says "configurable base URL/host/port" but never the **target runtime/packaging** (Docker? Node service? PaaS?), build/start commands, env vars, health check, or logging. It also doesn't restate the in-memory single-instance scaling limitation (which conflicts with horizontal scaling) as a non-goal in this capability.

---

## 4. Terminology inconsistency

The western theme has bled into the domain vocabulary, producing two names for the same concept:

- **"saloon"** (tasks 4.6) vs. **"lobby"** (proposal, room spec) — same concept.
- **"table"** (tasks 4.6, room spec "leave a table") vs. **"room"** (everywhere else) — same concept.

This will produce mismatched API routes, variable names, and tests, and creates genuine ambiguity in requirements about whether two things are the same entity.

**Recommendation:** Add a glossary to `design.md` defining one **canonical domain term per concept** (Lobby, Room, Player, Round/Game, Turn, Guess, Room code) and state that **themed words (Saloon, Table, Dalton) live only in UI copy**, never in requirements or code. The `room-based-multiplayer` "leave a table / return to the saloon" requirement should be reworded to canonical terms with the themed labels noted as display strings.

---

## 5. Tasks ↔ spec traceability

The tasks are well organized and broadly cover the four capabilities, but there is **no traceability matrix** and there are asymmetries in both directions.

**Requirements with weak or no task coverage:**
- Disconnect/reconnect — no task (because no requirement; add both).
- Room cleanup / TTL / expiry — no task.
- Room-code uniqueness/collision — not called out (task 2.2 covers join but not code generation).
- Concurrency/stale-guess handling — implied by 2.5 but not explicit.
- Hidden-word secrecy and security/rate-limiting — no task.
- Accessibility / reduced-motion — no task in section 5.
- Max-wrong-attempts and input normalization — partially implied by 3.4 but not explicit.

**Tasks at risk of being un-governed by a requirement:**
- 4.6 "leave-table / return to the saloon" introduces themed terms not defined in any spec glossary.
- 5.x animation tasks lean on the subjective presentation scenarios above; without testable criteria they can't be objectively "done."

**Recommendation:** Add a requirement→task→test traceability table to `tasks.md` or `design.md`, and add explicit **test tasks** (the current tasks list build steps but no unit/integration/E2E/concurrency/a11y testing — which matters here given the project's stated 100%-coverage, red-green TDD expectation).

---

## 6. OpenSpec convention check

What's already correct: directory layout, `## ADDED Requirements` delta format (appropriate for greenfield), normative `SHALL` language, Requirement→Scenario nesting with `WHEN/THEN`, and a `design.md` that records decisions *with* alternatives, risks, migration, and open questions. This is above-average OpenSpec hygiene.

Improvements:
- **Resolve the Open Questions** in `design.md` before approval — at least reconnect tolerance and rematch-settings mutability have direct requirement consequences.
- **Convert subjective scenarios** (Section 3.1) to observable Given/When/Then or demote them to design guidance.
- **Add negative/error-path scenarios** consistently (invalid input, full room — partly present, stale guess, room expired/not-found).
- Consider whether **"core game rules"** deserves its own capability spec rather than living implicitly inside `room-based-multiplayer`; the rules currently have no clear home.
- Consider adding a **state-machine diagram** (room + round lifecycle) to `design.md`.

---

## 7. Two broader flags

- **"Hangman" + "saloon" theming and audience.** Execution imagery and saloon (alcohol/gambling) cues may be a poor fit if a light-hearted or younger audience is intended. Worth an explicit audience statement; a common mitigation is reskinning the "failure" metaphor away from a literal gallows. The Dalton outlaw framing is already a step in this direction — make the intent explicit.
- **No privacy/PII stance.** If display names or any reconnect tokens are introduced later, decide up front whether anything is stored, and note it as a non-goal if not.

---

## Suggested approval gate (checklist)

- [ ] Canonical **Game Model** section: word source, shared board/strikes, what a turn governs, exact shared win/loss.
- [ ] Hangman constants: `maxWrongAttempts`, allowed guesses, normalization per language, turn advancement.
- [ ] Lifecycle requirements: disconnect, reconnect/grace period, mid-game leave, room TTL/cleanup, server-restart limitation.
- [ ] Room-code generation: charset/length, uniqueness, collision retry.
- [ ] Concurrency: stale/duplicate guess handling, server-authoritative ordering.
- [ ] Security: rate limits, input sanitization, **hidden-word never sent to clients pre-completion**.
- [ ] Presentation scenarios made testable or marked non-gating; **accessibility + reduced-motion** added.
- [ ] Bilingual scope clarified (word-list only vs. UI i18n).
- [ ] Deployment target/runtime, build/start, health check defined; single-instance limit noted as non-goal.
- [ ] Glossary added; saloon/table normalized to lobby/room in specs and tasks.
- [ ] Traceability matrix + explicit test tasks (aligning with TDD / 100%-coverage expectation).
- [ ] `design.md` Open Questions resolved.

---

## Bottom line

Good bones and correct OpenSpec form, but it currently reads more like a strong product brief plus capability labels than a build-ready spec. The single highest-value fix is to **define the actual two-player hangman rules and the room/round lifecycle precisely** — once those are locked, the presentation, deployment, and tasks tighten naturally around them.
