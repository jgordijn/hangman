# OpenSpec Review: `add-multiplayer-web-hangman`

**Date:** 2026-06-14
**Change ID:** `add-multiplayer-web-hangman`
**Schema:** `spec-driven`
**Created:** 2026-03-06

---

## Overview

This is a greenfield OpenSpec change for a browser-based multiplayer hangman game. The change defines four capabilities: room-based multiplayer, bilingual word selection, western comic-inspired presentation, and hostable web deployment. The overall quality of the specs is strong — the proposal is crisp, the design decisions are well-reasoned with alternatives documented, the requirements have clear Given/When/Then scenarios, and the tasks are organized into a logical build sequence.

---

## 1. Proposal Review

**Rating: Excellent**

The proposal (`proposal.md`) covers Why, What Changes, Capabilities, and Impact concisely. The scope is well-bounded: two-player co-op only, no accounts, no persistence, no native clients. The "What Changes" section is concrete, listing observable features rather than vague goals.

### Minor observation
The proposal's "What Changes" does not mention alternating turns, yet the `room-based-multiplayer` spec includes a "Guessing alternates between the two players" requirement and task 3.6 enforces it. This is a meaningful gameplay rule that deserves mention in the proposal. If alternating turns was an intentional design choice, the proposal should list it under "What Changes."

---

## 2. Design Review

**Rating: Very Good**

### Strengths
- **Clear decision framework:** Every decision has a rationale and considered alternatives. This makes the design defensible and easy to revisit later.
- **Honest risk disclosure:** The design acknowledges real risks (in-memory state loss, empty lobby during demos, visual scope creep) and proposes mitigations.
- **Good separation of concerns:** Room lifecycle, word selection, presentation, and deployment are treated as orthogonal concerns.

### Gaps and concerns

**A. No technology stack decision**
The design avoids choosing a runtime (Node.js, Python, Go, etc.), a frontend framework, or a real-time transport (WebSockets, SSE, polling). The config.yaml context is empty. For a greenfield project ready for implementation, this is a significant gap. The decision to use "a single full-stack web application" is architectural but not technological. Without a tech stack choice, implementation tasks like 1.1 ("Initialize the full-stack web application structure") are underspecified.

**B. Open questions remain unresolved**
Three of four open questions are still listed as open three months after creation (March 2026 → June 2026). These should be resolved before implementation:
- Room display names vs. generated labels/codes
- Reconnect tolerance policy
- Rematch settings flexibility (language/visibility changes)

**C. Room lifecycle gaps**
The design doesn't address:
- **Host disconnect:** What happens to the room and the remaining player when the host leaves or disconnects?
- **Room cleanup/expiration:** Rooms are in-memory only. Should abandoned waiting rooms time out? There's no task or requirement for this.
- **Race conditions:** The random-join flow doesn't specify behavior when two players attempt to join the same room simultaneously.

**D. Player identity model is absent**
The design doesn't define how players are identified or tracked. Without accounts, how does the system recognize a reconnecting player? How does it distinguish two browsers from two players? This impacts reconnect handling and room membership enforcement.

---

## 3. Specs Review (per capability)

### 3.1 `room-based-multiplayer` — Rating: Very Good

**Strengths:**
- Comprehensive coverage of room lifecycle: creation, visibility, discovery, joining, playing, rematch.
- Scenarios cover both happy paths and edge cases (full room rejection, no-availability for random join).
- Alternating turns is well-specified with clear scenarios.

**Gaps:**
- **No host-disconnect scenario:** If the host closes their browser or loses connection, what is the other player's experience? Does the room disappear, freeze, or transfer?
- **No room-abandonment/cleanup scenario:** Stale waiting rooms could accumulate in memory.
- **No reconnect scenario:** The design mentions reconnect handling as desirable, but there is no spec requirement for it.
- **No duplicate-join-prevention scenario:** Can the same player accidentally join the same room from two tabs?
- **"Saloon" terminology** appears in scenario descriptions but isn't defined or used consistently with "lobby" in the rest of the specs.

### 3.2 `bilingual-word-selection` — Rating: Very Good

**Strengths:**
- Clear specification of language selection at room creation, display in lobby/room, and preservation on rematch.
- Word list filtering requirement is well-defined with a concrete invalidation scenario.

**Gaps:**
- **No word list size or quality requirements:** The spec says "curated list of common words" but doesn't define what "common" means, how large the list should be, or what constitutes "curated." This leaves the implementer guessing about scope.
- **No word-length constraints:** Should words have a minimum or maximum length? Are single-letter words or extremely long compound words acceptable?
- **No normalization rules:** Should words be case-normalized? Are diacritics handled (relevant for Dutch words like "hé" or "café")?

### 3.3 `cartoon-game-presentation` — Rating: Good

**Strengths:**
- Clear artistic direction: western comic-inspired, Dalton-style outlaw, ambient motion.
- Animated feedback is specified for correct guesses, wrong guesses, and round-end states.
- Distinguishes between ambient motion and state-signaling animation.

**Gaps:**
- **Highly subjective requirements:** "Western comic-inspired," "playful," "subtle ambient motion" are qualitative judgments. Without a visual design reference or style guide, it's hard to verify these requirements objectively. Consider adding a reference image, mood board, or concrete examples of acceptable/unacceptable styles.
- **No accessibility requirements:** The spec describes visual-only feedback (animated reveals, swinging characters). What about players who can't perceive animations? Are there text equivalents or reduced-motion preferences?
- **No responsiveness/breakpoint requirements:** Does the visual style adapt to mobile screens? Is the game desktop-only?
- **Task 5.4** mentions restyling the hanging character, but the spec requirement only says "evokes a Dalton-style outlaw." There's no spec for the restyling process itself, which is fine — the spec is about what, not how.

### 3.4 `hostable-web-deployment` — Rating: Good

**Strengths:**
- Clear dual-mode requirement: laptop-local and remote-hosted.
- Shareable room links are specified for both deployment modes.

**Gaps:**
- **No port/host configurability requirements:** The spec says the application should be "configurable" but doesn't specify what environment variables, config files, or CLI arguments are expected.
- **No HTTPS/TLS requirement:** If the game is deployed remotely, should it support HTTPS? Self-signed certs? Plain HTTP only?
- **No browser compatibility requirements:** Which browsers must be supported? Is this Chrome-only for demos, or must it work on Firefox, Safari, Edge?
- **No build/packaging spec:** What does "the same build" mean — a Docker image, a tarball, a single binary? Task 6.1 and decision 1 mention "single deployable web service" but don't specify the packaging format.

---

## 4. Tasks Review

**Rating: Good**

### General observations
The 22 tasks are organized into 6 logical groups following the build sequence: foundations → backend → game rules → UI → presentation → deployment. This is a sensible ordering.

### Specific issues

**A. Missing testing tasks**
There are zero tasks for writing tests, despite the project instructions requiring 100% test coverage. At minimum, the following should be added:
- Unit tests for game rules (word selection, guess processing, win/loss detection)
- Unit tests for room lifecycle (creation, joining, state transitions)
- Integration tests for lobby discovery and random-join logic
- End-to-end tests or manual validation scenarios

**B. Underspecified foundation task**
Task 1.1 ("Initialize the full-stack web application structure") is ambiguous without a tech stack decision. What needs to be scaffolded?

**C. Task 3.6 placement**
"Enforce alternating turns" is filed under "Word selection and game rules" but is fundamentally a multiplayer/gameplay rule. It could reasonably live under section 2 (Multiplayer room backend) instead.

**D. Broad visual tasks**
Tasks 5.1–5.4 are qualitative and hard to estimate:
- 5.1: "Create the western comic-inspired visual system" — encompasses typography, color, panels, buttons, and room cards.
- 5.2: "Implement the illustrated hangman scene with subtle ambient motion" — requires illustration work plus animation.

These could be decomposed further or linked to a visual design deliverable.

**E. Validation task is monolithic**
Task 6.3 ("Validate the end-to-end flows for public rooms, private rooms, random join, bilingual play, and rematch behavior") bundles five distinct flows into one checkbox. Consider splitting into per-flow validation tasks.

---

## 5. Cross-Cutting Concerns

### 5.1 Config completeness
`config.yaml` only specifies `schema: spec-driven`. It has no project context (tech stack, conventions) and no per-artifact rules. For a project that's been in the planning phase for three months, adding tech stack context would significantly improve AI-assisted implementation.

### 5.2 Metadata
`.openspec.yaml` only contains `schema` and `created` date. Missing:
- Status/phase (proposed, in-progress, implemented, etc.)
- Assignee or owner
- Tags/labels

### 5.3 Terminology consistency
The specs use both "lobby" and "saloon" for the same concept. "Lobby" appears in proposals, design, and tasks. "Saloon" appears only in spec scenarios. Pick one term and use it consistently.

---

## 6. Summary

| Artifact | Rating | Key Issue |
|----------|--------|-----------|
| Proposal | ★★★★★ | Alternating turns not mentioned in "What Changes" |
| Design | ★★★★☆ | Missing tech stack decision; open questions unresolved |
| room-based-multiplayer spec | ★★★★☆ | No host-disconnect or reconnect scenarios |
| bilingual-word-selection spec | ★★★★☆ | No word list size/quality criteria |
| cartoon-game-presentation spec | ★★★☆☆ | Subjective requirements; no accessibility considerations |
| hostable-web-deployment spec | ★★★☆☆ | No browser compatibility or packaging format |
| Tasks | ★★★☆☆ | No testing tasks; broad visual tasks; monolithic validation |
| Config | ★★☆☆☆ | Empty context; no per-artifact rules |

### Top 5 actions before implementation

1. **Resolve open questions** — especially room display naming, reconnect policy, and rematch settings flexibility.
2. **Choose a tech stack** — update `config.yaml` with runtime, framework, and conventions, then refine task 1.1 accordingly.
3. **Add testing tasks** — unit, integration, and end-to-end validation tasks for all capabilities.
4. **Add room lifecycle edge cases** — host disconnect, room expiration, race conditions for random join.
5. **Define word list criteria** — minimum size, word length constraints, normalization rules, acceptable/unacceptable entry examples.

---

*Report generated from the main branch only. No worktree contents were consulted.*
