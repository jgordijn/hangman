# OpenSpec Review: `add-multiplayer-web-hangman`

**Review date:** 2026-06-14  
**Branch:** `main` (only files under `openspec/` in the working tree were reviewed; `.worktrees` and existing `.tmp` reports were not read)  
**Scope:** `openspec/config.yaml`, `openspec/changes/add-multiplayer-web-hangman/`, and the four capability specs under `openspec/changes/add-multiplayer-web-hangman/specs/`.

---

## 1. Executive Summary

The OpenSpec package is well-structured for a greenfield feature. It contains the expected artifacts: a change-level proposal, design, task list, and four capability specs (`room-based-multiplayer`, `bilingual-word-selection`, `cartoon-game-presentation`, `hostable-web-deployment`). The requirements are written as SHALL statements with Gherkin-style scenarios, and the design document provides clear architectural decisions and rationale.

Overall quality: **good**, with several **terminology inconsistencies** and a few **missing edge cases** that should be resolved before the package is treated as implementation-ready.

---

## 2. OpenSpec Structure Review

| Artifact | Present | Assessment |
|----------|---------|------------|
| `openspec/config.yaml` | Yes | Minimal. Contains only `schema: spec-driven`. The commented examples are not populated, so the project context, rules, and conventions are effectively undefined. This limits the value of the root config for AI-driven artifact generation. |
| `openspec/changes/add-multiplayer-web-hangman/.openspec.yaml` | Yes | Minimal. Contains `schema: spec-driven` and a `created` date but no `status`, `owner`, or `target` milestone. This is acceptable for a draft but should be enriched if the package is used for tracking. |
| `proposal.md` | Yes | Clear. Covers Why, What Changes, Capabilities, and Impact. |
| `design.md` | Yes | Strong. Contains Goals/Non-Goals, Decisions with rationale/alternatives, Risks, Migration Plan, and Open Questions. |
| `tasks.md` | Yes | Provides a 6-section implementation checklist, but tasks are high-level and lack acceptance criteria or traceability to specs. |
| Capability specs | Yes | Four specs, all using `ADDED Requirements` with SHALL statements and scenarios. |

No `CHANGED` or `REMOVED` requirements were expected because this is a greenfield project. That is correct.

---

## 3. Artifact-by-Artifact Review

### 3.1 `proposal.md`

**Strengths**
- The value proposition is clear: a demo-friendly, shareable, bilingual multiplayer hangman game.
- Capabilities map cleanly to the four spec directories, making navigation easy.
- Non-goals (accounts, rankings, P2P, >2 players, native clients) are explicit and appropriate.

**Weaknesses / Questions**
- The proposal describes gameplay as **cooperative** ("both players participate in the same hangman round"), but the `room-based-multiplayer` spec later introduces **strictly alternating turns**. Alternating turns is not cooperative in the usual sense; it is competitive/turn-based. The terminology should be reconciled.
- The phrase "saloon" is not used in the proposal, but it appears later in the `room-based-multiplayer` spec and in `tasks.md`. This is a minor but notable terminology drift from "lobby".

**Recommendation:** Clarify whether the product is "cooperative" (both players can contribute at any time) or "turn-based" (alternating turns). If turn-based is the intended product shape, update the proposal to say so.

### 3.2 `design.md`

**Strengths**
- Decision: single full-stack web app with server-managed room state is well-rationalized and matches the deployment requirement.
- Decision: in-memory, stateless-across-restarts model is appropriate for a first implementation and is explicitly called out as a trade-off.
- Risks are realistic (empty lobby, visual ambition, uneven word lists) and include mitigations.
- Migration plan is simple and correct for a greenfield project with no persistent data.

**Weaknesses / Questions**
- **Open Questions** are unresolved. Four questions remain that could materially affect implementation:
  1. Room display names vs. generated labels.
  2. Reconnect tolerance after a refresh.
  3. Whether rematch preserves visibility/language or allows changes.
  4. Strength of western theme in copy.
  
  These should be resolved or converted into explicit decisions before implementation begins, especially #3 (rematch settings) which affects the specs.
- The design says rooms can be in states `waiting`, `playing`, and `finished`, which is good, but it does not define what happens when a player leaves during `playing` or `waiting`. This gap is also present in the specs.

**Recommendation:** Resolve the open questions and add a decision or spec requirement for mid-game/player departure behavior.

### 3.3 `tasks.md`

**Strengths**
- Covers the full implementation surface: foundations, backend, word/game rules, UI, presentation, deployment.
- Task 3.5 (rematch preserving language) and Task 3.6 (alternating turns) are explicit.

**Weaknesses / Questions**
- Tasks are **not SMART** and do not contain acceptance criteria. For example, "1.1 Initialize the full-stack web application structure" is open-ended. Without clear done criteria, two different implementers could produce very different outputs.
- There is no traceability mapping tasks to spec requirements. For example, Task 2.2 (direct-link join) should reference the relevant requirement in the `room-based-multiplayer` spec.
- Task 4.6 uses "saloon" while Task 4.1 uses "lobby". This is inconsistent.
- Task 3.6 introduces alternating turns, but this requirement is not explicitly in the `room-based-multiplayer` spec as a SHALL. The spec has a scenario describing it, but the SHALL statement itself is missing. This is a traceability gap.
- No explicit testing or validation tasks (e.g., unit tests, E2E tests, manual validation checklist) are listed. Task 6.3 mentions validation but only at a high level.

**Recommendation:** Rewrite tasks with acceptance criteria and explicit links to spec requirements. Fix the "saloon" vs. "lobby" terminology and add a testing task.

### 3.4 Spec: `room-based-multiplayer`

**Strengths**
- Good coverage of public lobby discovery, private rooms, direct links, random join, shared state, alternating turns, leave action, and rematch.
- Scenarios include both happy path and error cases (full room rejection, no public rooms, out-of-turn guess).
- Visibility and language settings are integrated into room creation.

**Weaknesses / Questions**
- **Terminology drift:** The requirement "Players can leave a table and return to the saloon" uses the western-themed term "saloon" while the rest of the spec and proposal use "lobby". Pick one term and use it consistently.
- **Missing edge case:** What happens when a player leaves a room? Does the room become waiting again, does it close, or is the remaining player notified? The design mentions `waiting`, `playing`, `finished` statuses but does not define transitions caused by departure.
- **Missing edge case:** The "Full room rejects additional join attempts" scenario does not specify the UI/UX for the rejected player (e.g., shown an error page, redirected to lobby, offered to create a new room).
- **Missing requirement:** The requirement for alternating turns is described only in a scenario, not as a top-level SHALL. There should be a SHALL statement such as "The system SHALL enforce alternating turns during an active round."
- **Duplicate guess handling:** The bilingual/task documents mention duplicate-guess handling, but this spec does not explicitly require it. It only says "non-duplicate letter" in one scenario precondition. Add a SHALL for duplicate-guess behavior.
- **"Real time" is vague:** The shared-state requirement says players see updates "in real time". For a spec, this should be quantified or defined as "immediately after the server authoritative state changes," otherwise it becomes hard to test.

**Recommendation:** Add a SHALL for alternating turns, add a SHALL for duplicate-guess handling, define departure behavior, and standardize "saloon/lobby" terminology.

### 3.5 Spec: `bilingual-word-selection`

**Strengths**
- Clear SHALL statements for language selection, display in lobby/room, curated word lists, filtering, and rematch language preservation.
- Scenarios are concrete and cover Dutch and English equally.
- The requirement to exclude malformed or unsuitable entries is appropriate for hangman.

**Weaknesses / Questions**
- **"Curated common words" is undefined.** The spec does not say how many words are expected, how they are curated, or what "common" means. This is acceptable as an implementation detail, but it should be documented in a data dictionary or design decision if not in the spec.
- **No negative scenario for language change:** The design's open question asks whether rematch allows changing language. The spec currently says language is preserved on rematch. If that decision is final, the design's open question should be closed. If not, the spec needs an alternative scenario.
- **Filtering criteria are vague:** "Malformed tokens, empty values, and non-word artifacts" is a good start, but it could be more testable (e.g., minimum length, allowed characters, no spaces). Hangman-specific rules (e.g., no one-letter words) are not mentioned.
- **No requirement for word uniqueness or randomization:** The spec says words are selected from the list but does not require random selection or avoid repeating the immediately previous word.

**Recommendation:** Add criteria for word list size, filtering rules, and randomization/anti-repetition behavior. Close the rematch language-change open question in the design.

### 3.6 Spec: `cartoon-game-presentation`

**Strengths**
- The western comic theme is well described and tied to specific UI surfaces (lobby, room, gameplay, room cards, buttons).
- Ambient motion is explicitly required to not block play state — a good testable constraint.
- The Dalton-style outlaw is a concrete visual anchor for the hangman character.
- Animated feedback is required for correct guesses, wrong guesses, and round-end outcomes.

**Weaknesses / Questions**
- **"Western comic-inspired" is subjective.** The spec mitigates this with the Dalton outlaw, but there is no reference palette, typography, or design tokens. This makes the spec hard to test objectively. Consider adding a reference or design file link.
- **No accessibility requirements:** Animated scenes, western fonts, and high-contrast comic styling can introduce readability issues. At minimum, the spec should require that text remains legible and animations respect reduced-motion preferences.
- **"Animated feedback" is not quantified:** The spec does not define animation duration, easing, or whether animations can be skipped. This can lead to inconsistent UX.
- **The "saloon" terminology is missing here** but appears in `room-based-multiplayer`. If the western theme is meant to rename the lobby to "saloon," the presentation spec should own that terminology and propagate it consistently.

**Recommendation:** Add accessibility requirements (legibility, `prefers-reduced-motion`), define animation constraints, and decide whether the lobby is branded as "saloon" across all artifacts.

### 3.7 Spec: `hostable-web-deployment`

**Strengths**
- Covers both local laptop and hosted server deployment modes.
- Direct room links are required to work in both modes.
- Multiplayer state is explicitly required to be coordinated by the deployment host, not peer-to-peer.

**Weaknesses / Questions**
- **Deployment configuration is under-specified.** The spec says the system "SHALL support configuration of deployment address information" but does not specify what configuration keys exist, how they are provided (env vars, config file, CLI flags), or how invalid/missing configuration is handled.
- **No requirement for health checks or readiness:** For a hosted deployment, it is useful to know whether the service is running before routing traffic to it.
- **No mention of in-memory state limitations:** The design states that room state is in-memory and lost on restart. This is an important deployment/runtime consideration (e.g., single-instance deployments, rolling updates) that should be mentioned in the deployment spec or its risks.
- **No mention of WebSocket/long-polling transport:** The multiplayer real-time requirement implies a transport choice. The deployment spec should at least state which transport(s) are supported (e.g., WebSocket with fallback) or leave it as an implementation decision documented in the design.
- **Room link generation is not described:** The spec says room URLs are generated but does not describe the URL shape, path, or room ID format. This is a testability gap.

**Recommendation:** Add explicit configuration variables (e.g., `HOST`, `PORT`, `BASE_URL`), define URL shape for room links, document the in-memory state limitation, and specify the real-time transport.

---

## 4. Cross-Cutting Issues

### 4.1 Terminology Inconsistency: "Lobby" vs. "Saloon"

- `proposal.md`: uses **lobby**.
- `tasks.md` 4.1: uses **lobby**.
- `tasks.md` 4.6: uses **saloon**.
- `room-based-multiplayer/spec.md`: uses **saloon** in one requirement but **lobby** everywhere else.
- `cartoon-game-presentation/spec.md`: uses **lobby**.

**Impact:** Implementers and reviewers will be confused about the canonical name for the main discovery screen. This is particularly important for URL paths, component names, and copy.

**Recommendation:** Choose one term. If the western theme is central, use **saloon** everywhere; otherwise use **lobby** everywhere. Update all artifacts consistently.

### 4.2 "Cooperative" vs. "Alternating Turns"

- `proposal.md` describes the gameplay as **cooperative**.
- `tasks.md` 3.6 and `room-based-multiplayer/spec.md` describe **alternating turns** where only one player can guess at a time and the other player is blocked.

**Impact:** These are different gameplay models. Cooperative hangman typically means both players work together; turn-based means they take turns. The current wording is contradictory.

**Recommendation:** Either change the proposal to describe the game as "turn-based two-player hangman" or change the spec/tasks to remove the turn restriction and allow both players to guess cooperatively. If alternating turns is the intended model, ensure the product language is consistent.

### 4.3 Missing Mid-Game Departure Behavior

Neither the design nor the specs define what happens when a player leaves a room before a round ends. Possible behaviors include:
- Room returns to `waiting` and another player can join.
- Room is closed and the remaining player is returned to the lobby/saloon.
- Room is marked abandoned with a timeout.

**Impact:** This is a core lifecycle edge case that affects both the backend implementation and the UI.

**Recommendation:** Add a decision in `design.md` and a SHALL/scenario in `room-based-multiplayer/spec.md`.

### 4.4 Lack of Requirement IDs and Traceability

None of the specs assign IDs to requirements or scenarios. Without IDs, it is difficult to:
- Link tests to specific requirements.
- Review which requirements are covered by which tasks.
- Track changes across versions of the spec package.

**Recommendation:** Add short IDs to each requirement and scenario (e.g., `R-MP-01`, `S-MP-01-01`). Update `tasks.md` to reference these IDs.

### 4.5 Minimal Root and Change-Level Config

Both `openspec/config.yaml` and `.openspec.yaml` are essentially empty. They do not provide:
- Project context (tech stack, conventions, domain knowledge).
- Per-artifact rules.
- Status or lifecycle metadata.

**Impact:** The value of the OpenSpec framework is reduced because the configuration layer is not providing guidance or governance.

**Recommendation:** Populate the configs with at least the project context, the list of artifacts, and the intended status of this change package.

---

## 5. Recommendations Summary (Prioritized)

| Priority | Recommendation | Rationale |
|----------|----------------|-----------|
| **High** | Resolve "cooperative" vs. "alternating turns" and update all artifacts. | Core gameplay model inconsistency. |
| **High** | Standardize "lobby" vs. "saloon" terminology. | Avoids confusion in implementation and UX copy. |
| **High** | Add mid-game departure behavior to design and spec. | Critical lifecycle edge case. |
| **Medium** | Add requirement IDs and link tasks to specs. | Improves traceability and testability. |
| **Medium** | Add acceptance criteria to tasks. | Makes implementation scope unambiguous. |
| **Medium** | Define deployment configuration variables, URL shape, and transport. | The deployment spec is too vague to test. |
| **Low** | Populate `openspec/config.yaml` and `.openspec.yaml` with project context and status. | Improves AI artifact generation and package governance. |
| **Low** | Add accessibility and animation constraints to the presentation spec. | Quality and inclusivity. |
| **Low** | Add word-list criteria (size, allowed characters, anti-repetition) to the bilingual spec. | Improves testability. |

---

## 6. Conclusion

The `add-multiplayer-web-hangman` OpenSpec package is a solid, coherent starting point. The proposal, design, and capability specs are aligned at a high level, and the scenarios cover the primary user flows. The main issues are **terminology inconsistencies** (lobby/saloon, cooperative/turn-based) and **missing edge-case requirements** (player departure, duplicate guesses, configuration details). Resolving these issues and adding requirement IDs and traceability would bring the package to implementation-ready quality.

**Overall verdict:** Good foundation. Needs revision before implementation begins.
