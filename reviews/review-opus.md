# OpenSpec Review — `add-multiplayer-web-hangman`

**Reviewer:** Ada
**Date:** 2026-06-14
**Scope:** `openspec/changes/add-multiplayer-web-hangman/` (proposal, design, tasks, 4 capability specs)

---

## Summary

The change is well-structured and **passes `openspec validate --changes --strict`** (1 passed, 0 failed). It is a greenfield proposal for a multiplayer web hangman game with public/private rooms, lobby discovery, random join, direct links, Dutch/English word sets, turn-based co-op play, a western-comic theme, and dual local/hosted deployment.

The artifacts are coherent and demo-focused. The proposal, design decisions (with alternatives), and tasks are all present and mostly map cleanly to the four capability specs. The main weaknesses are a few **internal inconsistencies between design.md and the specs**, and several **undefined edge cases** (disconnects, loss threshold, private-link security) that should be nailed down before implementation.

**Status (tooling):** `0/27 tasks` complete — no implementation has started in this folder.

---

## Strengths

- Clear `Why` / `What Changes` / `Capabilities` / `Impact` structure in the proposal.
- Strong `Decisions` section with rationale **and** rejected alternatives (server-authoritative state, in-memory rooms, curated word lists, single full-stack service).
- Explicit `Goals / Non-Goals` keep scope contained (no accounts, no P2P, max two players, no competitive mode).
- Every requirement has at least two WHEN/THEN scenarios, including the negative/edge cases (full room, no public rooms, out-of-turn guess).
- Tasks are grouped logically (foundations → backend → rules → UI → presentation → deployment) and most trace to a requirement.
- `Risks / Trade-offs`, `Migration Plan`, and `Open Questions` are all populated.

---

## Inconsistencies (should fix)

1. **"Cooperative" vs. turn-based framing.**
   The proposal and design repeatedly describe *"two-player cooperative gameplay"*, but `room-based-multiplayer` adds a hard requirement **"Guessing alternates between the two players"** (and task 3.6). Co-op + strict alternating turns is a legitimate model, but the design never describes a turn system at all — turns appear only in the spec and tasks. **Action:** add a design decision describing the turn model (whose turn first, how turn passes, behaviour on duplicate/invalid guess) so design and specs agree.

2. **Rematch settings: spec says "preserve", design still asks.**
   `bilingual-word-selection` requires *"Rematches preserve room language"*, yet design Open Question #3 still asks *"Should rematch keep all room settings fixed, or should the host be allowed to change visibility or language between rounds?"* These contradict. **Action:** resolve the open question or scope it to visibility only (language is already decided).

---

## Gaps / Undefined behaviour (recommend adding requirements)

3. **Player disconnect / mid-game leave.**
   There is a `Players can leave a table` requirement, but **no scenario describes what happens to the room or the remaining player** when one player leaves or disconnects during an active round. Does the room reset to `waiting`? Become joinable again? End the round? The design lists reconnect as a risk ("where feasible") but it is not specified. This is the most important functional gap for a real-time two-player game.

4. **Loss threshold / max wrong attempts is never defined.**
   Specs reference *"wrong-attempt count"* and *"win/loss detection"* (task 3.4) but no requirement states how many wrong guesses cause a loss. Hangman has a conventional limit, but it should be pinned down (and it couples to the presentation's "hangman failure state" stages).

5. **Private-room link security.**
   Private rooms are "hidden from discovery", so their only protection is the unguessability of the room URL. No requirement states that room IDs must be non-sequential / hard to guess. **Action:** add a requirement that private room identifiers are sufficiently random to prevent enumeration.

6. **Empty-lobby state.**
   Random join has an explicit "no availability" scenario, but the lobby listing has no scenario for "no public rooms exist" (what the player sees). Minor UX gap.

7. **Real-time transport over the internet.**
   `hostable-web-deployment` requires server-coordinated state and shareable links, but nothing addresses secure transport (HTTPS/WSS) for the hosted mode — relevant once real-time sockets cross the internet.

8. **Character set / word normalization.**
   `Word lists avoid malformed entries` is good but vague. Dutch introduces case and digraph considerations (e.g. `ij`) and possible accents. Worth one scenario clarifying letter-matching rules (case-insensitive, accepted alphabet).

---

## Subjective / hard-to-verify requirements

9. The `cartoon-game-presentation` requirements use language like *"subtle"*, *"gently alive"*, *"playful"*, *"feels like part of the game world"*. These are appropriate for a visual product spec but are **not objectively testable**. Consider pairing each with a concrete, checkable acceptance signal (e.g. "at least one looping ambient animation is present on the scene", "distinct win vs. loss end screens exist") so implementation can be verified.

10. **IP reference.** The theme mandates a *"Dalton-inspired"* outlaw with *"striped yellow prison clothing"* and references *"Lucky Luke-style energy"* in the design. For a publicly hosted demo this leans on recognizable third-party IP — worth a conscious decision to keep it "inspired by" / generic rather than a direct likeness.

---

## Tasks vs. requirements traceability

Coverage is good. Spot check:

| Requirement area | Task(s) |
|---|---|
| Public lobby / private rooms / random join | 2.3, 2.4, 4.1 |
| Direct-link join + 2-player cap | 2.2 |
| Synchronized shared state | 2.5, 4.4 |
| Alternating turns | 3.6 |
| Leave table | 4.6 |
| Rematch | 3.5, 4.5 |
| Language selection + curated lists | 3.1–3.3, 4.2 |
| Presentation + animation | 5.1–5.4 |
| Local + hosted deployment + links | 1.2, 6.1–6.3 |

**Missing task:** no task covers disconnect/reconnect handling (gap #3). If that becomes a requirement, add a backend task under section 2.

---

## Recommendations (priority order)

1. **Resolve disconnect/leave-mid-game behaviour** — add a requirement + scenario and a backend task.
2. **Define the wrong-guess loss threshold** explicitly in `room-based-multiplayer` or `bilingual-word-selection`.
3. **Reconcile the co-op vs. turn-based framing** by adding a turn-model decision to design.md.
4. **Resolve the rematch open question** so it stops contradicting the "preserve language" requirement.
5. **Add a private-room-id unguessability requirement.**
6. Add concrete acceptance signals to the presentation requirements.
7. Make a deliberate call on the Dalton/Lucky-Luke IP styling.

---

## Verdict

The change is **structurally sound and ready to implement after the functional gaps above are addressed** — particularly the disconnect/mid-game-leave behaviour and the loss threshold, which affect core gameplay rather than polish. The inconsistencies are small and easy to fix. Nothing here blocks `openspec` validation; these are content-quality and completeness notes.
