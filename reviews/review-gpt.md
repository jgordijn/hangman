# OpenSpec Review Report: `add-multiplayer-web-hangman`

Generated: 2026-06-14

## Scope reviewed

- `openspec/config.yaml`
- `openspec/changes/add-multiplayer-web-hangman/.openspec.yaml`
- `openspec/changes/add-multiplayer-web-hangman/proposal.md`
- `openspec/changes/add-multiplayer-web-hangman/design.md`
- `openspec/changes/add-multiplayer-web-hangman/tasks.md`
- `openspec/changes/add-multiplayer-web-hangman/specs/room-based-multiplayer/spec.md`
- `openspec/changes/add-multiplayer-web-hangman/specs/bilingual-word-selection/spec.md`
- `openspec/changes/add-multiplayer-web-hangman/specs/cartoon-game-presentation/spec.md`
- `openspec/changes/add-multiplayer-web-hangman/specs/hostable-web-deployment/spec.md`

Validation commands run:

```bash
openspec validate --all --strict
openspec list --specs
openspec list
```

Results:

- `openspec validate --all --strict`: **passed** (`change/add-multiplayer-web-hangman`)
- `openspec list --specs`: **No specs found** for active/baseline specs
- `openspec list`: **one pending change**, `add-multiplayer-web-hangman`, with `0/27 tasks`

## Executive summary

The OpenSpec change is structurally valid and describes a coherent greenfield product: a browser-based, two-player, room-based hangman game with public/private rooms, direct links, random joining, Dutch/English word selection, western-comic presentation, and local/hosted deployment.

The specs are a good product-level draft, but they are **not yet precise enough for deterministic implementation**. The largest gaps are behavioral contracts: room state transitions, player identity, reconnect/leave semantics, exact hangman rules, rematch coordination, realtime protocol behavior, URL/link behavior, word-list constraints, and objective acceptance criteria for visual/deployment requirements.

Recommended status: **valid draft; clarify before implementation starts**.

## What is covered well

- Public rooms are discoverable only while waiting and joinable.
- Private rooms are hidden from lobby discovery and random assignment.
- Every room has a direct URL.
- Full rooms reject additional join attempts.
- Join Random Room has available and no-availability scenarios.
- Gameplay is server-authoritative in the design.
- Both players share puzzle progress, wrong-attempt count, status, and guess history.
- Turn alternation is explicitly required.
- Dutch or English language is selected at room creation.
- Lobby and room views expose the selected language.
- Rounds use curated static word lists.
- Rematches preserve language.
- The western comic presentation is treated as a product requirement, not optional polish.
- Deployment must support both laptop/local and hosted/browser-accessible operation.
- In-memory, single-instance state is an explicit early design choice.

## Findings and recommendations

### 1. Room lifecycle needs a formal state machine — **high**

Current docs mention `waiting`, `playing`, and `finished`, but do not define all transitions.

Missing/ambiguous:

- Does gameplay start automatically when the second player joins, or after a start action?
- What happens when a player opens a link to a room that is already `playing` or `finished`?
- Are empty rooms deleted immediately, after a timeout, or only on restart?
- Can a public finished room ever become visible again?
- Is rematch a room status, a round status, or a transition from `finished` back to `playing`?
- What is shown for unknown, expired, or deleted rooms?

Recommendation: add a lifecycle table covering states, events, guards, resulting states, and user-facing messages.

### 2. Player identity and seat assignment are undefined — **high**

The specs require two-player limits and turn enforcement, but do not define how a player is recognized.

Missing/ambiguous:

- Anonymous cookie/session ID, local storage ID, connection ID, nickname, generated display name, or another identity model?
- Can the same browser/session occupy both seats in two tabs?
- Can a player refresh or reopen a link and reclaim the same seat?
- Are spectators explicitly disallowed, or can full-room links show read-only state?
- Is there a host/guest role after the second player joins?

Recommendation: define anonymous identity, seat assignment, duplicate-tab behavior, host/guest semantics, and whether spectating is out of scope.

### 3. Leave, refresh, disconnect, and reconnect behavior are blocking open questions — **high**

The design lists reconnect tolerance as an open question, and the leave-table requirement only says the UI returns to the saloon.

Missing/ambiguous:

- Does leaving release the player's seat or only navigate away?
- If the host leaves a waiting public room, is the room removed from the lobby?
- If one player disconnects during play, does the round pause, continue, forfeit, or expire?
- How long can a disconnected player reclaim a seat?
- Can another player replace a disconnected player?
- What does the remaining player see?

Recommendation: add explicit presence requirements and scenarios for leave, refresh, disconnect, reconnect, timeout, and replacement/forfeit behavior.

### 4. Core hangman rules are underspecified — **high**

The tasks mention guess processing, wrong-attempt tracking, win/loss detection, duplicate handling, and turn alternation, but the specs do not define exact gameplay rules.

Missing/ambiguous:

- Maximum wrong guesses.
- Single-letter guesses only vs whole-word guesses.
- Case-insensitive handling.
- Allowed alphabets for Dutch and English.
- Treatment of Dutch diacritics, accents, spaces, hyphens, apostrophes, and compounds.
- Whether duplicate guesses are rejected without consuming a turn.
- Whether invalid guesses are rejected without consuming a turn.
- Whether both correct and incorrect valid guesses pass the turn.
- Formal win and loss conditions.
- Whether the full word is revealed at loss.

Recommendation: add a dedicated game-rules requirement set or expand `room-based-multiplayer` with exact validation, turn, win/loss, and reveal rules.

### 5. Rematch coordination is ambiguous — **high**

The spec says players can start another round after a round ends, but not how agreement works.

Missing/ambiguous:

- Is one player's rematch action enough, or must both players confirm?
- What state/message appears while only one player has requested rematch?
- Can the host change language or visibility between rounds?
- Who gets the first turn in the next round?
- Is previous guess history cleared? Presumably yes, but not stated.
- Can rematch occur if one player has left or disconnected?

Recommendation: model rematch explicitly, for example `finished` → `rematch pending` → `playing`, with clear confirmation and first-turn rules.

### 6. Random join needs concurrency and selection semantics — **medium/high**

The happy path is covered, but race behavior is not.

Missing/ambiguous:

- Uniform random selection vs oldest waiting room vs implementation-defined selection.
- What happens if two players click Join Random Room simultaneously for one open slot?
- Does assignment have to be atomic server-side?
- Should random join avoid rooms created by the same session?

Recommendation: specify atomic assignment and either define the selection algorithm or explicitly state it is implementation-defined while preserving fairness/no double-join guarantees.

### 7. Direct room URL contract is incomplete — **medium/high**

The specs require shareable room URLs but not their shape or security characteristics.

Missing/ambiguous:

- Route format, e.g. `/rooms/:roomId` or `/r/:code`.
- ID/code length, entropy, and whether private room URLs must be unguessable.
- Behavior for unknown, expired, full, playing, finished, or deleted rooms.
- Whether generated links use configured base URL or request-host fallback.
- Whether room visibility/language are encoded in the URL or stored server-side only.

Recommendation: define URL shape, base URL behavior, private-link entropy expectations, and invalid-link scenarios.

### 8. Word-list quality criteria are not measurable — **medium/high**

The specs say word lists are curated, common, and exclude unsuitable entries, but acceptance criteria are subjective.

Missing/ambiguous:

- Minimum number of words per language.
- Minimum/maximum word length.
- Allowed character set and normalization rules.
- Handling of repeated words across rematches in the same room.
- Lowercase/uppercase storage and display conventions.
- Whether the secret word is ever sent to clients before round end.

Recommendation: define measurable list constraints and state that the server must not reveal the secret word to clients until the round ends, unless the chosen architecture has another explicit protection.

### 9. Realtime synchronization is a direction, not yet a contract — **medium**

The design rejects polling-only sync and requires realtime push, but does not define required event semantics.

Missing/ambiguous:

- WebSocket, Socket.IO, Server-Sent Events, or framework-specific transport.
- Command/event names and payload shape.
- Error responses for invalid, duplicate, stale, or out-of-turn guesses.
- Reconnect behavior at the protocol level.
- Ordering/idempotency expectations for near-simultaneous actions.

Recommendation: either choose a transport in `design.md` or keep it implementation-defined but add required message semantics and validation outcomes.

### 10. Lobby behavior needs more acceptance criteria — **medium**

The lobby lists public waiting rooms, but the live behavior is not precise.

Missing/ambiguous:

- Does the lobby update live, poll, or require manual refresh?
- What metadata must each room card show besides language?
- Required empty-state behavior.
- Sorting of room list.
- What happens if a listed room becomes unavailable just before a player clicks join?

Recommendation: add scenarios for empty state, stale room entries, list updates, sorting, and unavailable-room join attempts.

### 11. Presentation requirements are directionally good but hard to verify — **medium**

The cartoon/western specs capture product intent, but many requirements are subjective.

Missing/ambiguous:

- Minimum required themed elements for lobby, waiting room, and gameplay.
- Which specific scene elements must animate in the first version.
- Reduced-motion behavior for users who prefer less animation.
- Accessibility/readability requirements for contrast, focus states, keyboard use, and screen readers.
- Whether animations can be disabled without failing the product requirement.

Recommendation: add objective visual acceptance criteria and accessibility/reduced-motion requirements.

### 12. IP/trademark language may create avoidable risk — **medium**

The spec references a `Dalton-style outlaw` and the design mentions `Lucky Luke-style energy`. This is clear directionally, but it may invite copying protected characters or trade dress too closely.

Recommendation: rephrase requirements toward original art direction, e.g. `lanky western-comic outlaw with striped prison-inspired clothing and playful silhouette`, and explicitly require original, non-infringing artwork.

### 13. Deployment/runtime requirements lack operational detail — **medium**

The hostable deployment spec says the game should run locally and remotely, but does not define the operational contract.

Missing/ambiguous:

- Expected runtime/framework/package manager.
- Host/port/base URL environment variable names.
- Whether local demo must bind to `localhost` only or LAN-accessible `0.0.0.0`.
- Reverse proxy/TLS assumptions for hosted mode.
- Single-instance limitation for in-memory rooms.
- Health check or startup verification.

Recommendation: add configuration names and deployment acceptance checks, especially base URL/link generation and single-instance assumptions.

### 14. Test expectations are absent from tasks — **medium**

The task list is implementation-oriented but does not include explicit tests or acceptance validation. Given the behavioral complexity, this increases risk.

Recommendation: add test tasks for:

- room lifecycle/state transitions
- public/private discovery
- direct links and invalid links
- random join atomicity
- turn enforcement and duplicate/invalid guesses
- win/loss detection
- Dutch/English word selection and normalization
- rematch flow
- disconnect/reconnect/leave behavior once defined
- deployment/base URL link generation

### 15. Active baseline specs are empty — **low**

`openspec/specs/` has no active specs. For a greenfield project this is acceptable before the change is applied, but it means all current requirements live only inside the pending change.

Recommendation: after the change is accepted, apply/archive it so the capabilities become active baseline specs.

### 16. Minor formatting cleanup — **low**

`room-based-multiplayer/spec.md` contains extra blank lines before the rematch requirement. This does not affect validation.

Recommendation: clean up whitespace when next editing the spec.

## Suggested next edits before implementation

1. Add a formal room lifecycle/state-machine section.
2. Define anonymous player identity, seat assignment, and duplicate-tab behavior.
3. Decide leave/disconnect/reconnect semantics.
4. Specify exact hangman rules and word normalization.
5. Define rematch confirmation and next-round behavior.
6. Clarify random-join atomicity and direct-link URL behavior.
7. Add measurable word-list and visual/accessibility criteria.
8. Add explicit test tasks for the core state machines and game rules.

## Overall assessment

The OpenSpec change is well-formed and directionally strong. It is suitable for product alignment, but should be tightened before being used as the source of truth for implementation. The key improvement is to turn broad product requirements into verifiable behavioral contracts, especially around multiplayer state, identity, and game-rule edge cases.
