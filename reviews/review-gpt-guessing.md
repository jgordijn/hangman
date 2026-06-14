# OpenSpec review: where implementation would require guessing

Scope reviewed: `openspec/config.yaml` and `openspec/changes/add-multiplayer-web-hangman/**`. I did not inspect `.worktrees` or existing reports.

## Short answer

The lowest-trust areas are the **subjective product experience** and the **unwritten edge-case behavior** around realtime multiplayer. A developer could build a technically valid app from the current specs, but would still need to guess what the user really wants for visual style, hangman rules, room lifecycle, reconnect/leave behavior, rematch consent, word-list quality, and deployment expectations.

## Highest-risk guessing areas

### 1. Western comic/Dalton-inspired presentation

Current wording such as “western comic-inspired,” “playful,” “polished,” “subtle ambient animation,” and “Dalton-style outlaw” is directionally useful but not testable. This is where I have the least trust that the result will match the user’s mental image.

Assumptions an implementer would make:
- How close to Lucky Luke/Dalton styling is desired versus legally safer homage.
- Which specific visual motifs matter most: saloon, gallows, desert, wanted posters, comic panels, dust clouds, etc.
- What “polished” means for a first version.
- How much animation is enough, and how much is distracting.
- Whether mobile/responsive quality is part of “polished.”

Suggested improvements:
- Add a concrete visual acceptance section with required motifs, prohibited motifs, and 2–3 reference screenshots or style adjectives ranked by priority.
- Define minimum animation requirements, e.g. “at least one looping ambient prop animation in waiting/gameplay and at least one distinct animation for correct, incorrect, win, and loss states.”
- Add accessibility expectations: reduced-motion support, contrast, readable puzzle text while animations run.
- Consider changing “Dalton-style” to a safer, original description unless explicit IP homage is intended.

### 2. Core hangman game rules

The specs say shared progress, wrong-attempt count, duplicate handling, win/loss detection, and alternating turns, but they do not define the actual rule table.

Assumptions an implementer would make:
- Maximum wrong guesses before loss.
- Whether guesses are letters only or whole-word guesses are allowed.
- What characters are valid for Dutch and English guesses.
- How to handle Dutch `ij`, accents/diacritics, spaces, hyphens, apostrophes, casing, and repeated letters.
- Whether duplicate guesses are rejected without consuming a turn.
- Who gets the first turn and how first turn changes on rematch.

Suggested improvements:
- Add a “Hangman rules” requirement with explicit max mistakes, valid input, normalization, duplicate behavior, turn-passing behavior, and end-state conditions.
- Add scenarios for duplicate correct letter, duplicate wrong letter, invalid character, final winning guess, final losing guess, and simultaneous guess race.

### 3. Cooperative gameplay versus alternating turns

The proposal emphasizes “two-player cooperative gameplay,” while tasks/specs require alternating turns. That may be intended, but it changes the feel of the game significantly.

Assumptions an implementer would make:
- Whether cooperative means both players work together but only one may submit at a time.
- Whether players can discuss/see whose turn it is.
- Whether waiting for a slow/inactive player should block the game indefinitely.

Suggested improvements:
- Clarify the intended multiplayer mode in product language: “cooperative turn-taking hangman.”
- Add timeout/pass-turn behavior if the active player disconnects or leaves.
- Require the UI to show active player and disabled controls for the inactive player.

### 4. Room lifecycle, leave behavior, and reconnects

The specs define joining, listing, and rematch, but not what happens when players leave, refresh, disconnect, or return.

Assumptions an implementer would make:
- If the host leaves a waiting room, whether the room is deleted.
- If one player leaves an active game, whether the other player wins, waits, or the room closes.
- Whether browser refresh preserves player identity.
- Whether direct links can be reused by a previous player.
- How long empty/stale rooms remain in memory.
- Whether “leave table and return to saloon” means leaving the room or merely navigating away.

Suggested improvements:
- Add lifecycle requirements for host leave, guest leave, active-player disconnect, reconnect grace period, empty-room cleanup, and stale public-room cleanup.
- Define player identity mechanism for anonymous users, at least at the session/browser-tab level.
- Add scenarios for refresh during waiting, refresh during active game, and second player disconnecting.

### 5. Rematch flow

The spec says players can choose to play again, but not the consent model.

Assumptions an implementer would make:
- Whether one player can start a rematch or both must agree.
- Whether visibility can change between rounds.
- Whether language can change between rounds; design says open question, spec says preserve language.
- Whether the next word must differ from the previous word.
- Who starts after rematch.

Suggested improvements:
- Add explicit rematch state machine: finished → rematch requested → new round, with one-player or two-player consent defined.
- Add scenarios for one player requesting rematch, the other declining/leaving, and new round preserving language.

### 6. Word-list quality and language handling

“Curated common words” and “unsuitable entries” are not enough to ensure a satisfying Dutch/English hangman experience.

Assumptions an implementer would make:
- Minimum/maximum word length.
- Number of words per language.
- Whether proper nouns, profanity, slang, compound words, plurals, conjugations, or loanwords are allowed.
- Whether Dutch words with accents are normalized or excluded.
- Whether words may repeat across rematches.

Suggested improvements:
- Define word-list acceptance criteria: size, length range, allowed character set, excluded categories, duplicate policy, and language-review expectations.
- Add scenarios for invalid entries with spaces, punctuation, numbers, uppercase, diacritics, and empty values.

### 7. Lobby and random matchmaking details

The basic lobby behavior is clear, but operational details are unspecified.

Assumptions an implementer would make:
- Random selection algorithm when multiple rooms are eligible.
- Room ordering in the lobby.
- What metadata appears on room cards besides language.
- How to handle two guests joining the same room concurrently.
- Whether public rooms have human-readable names/codes.

Suggested improvements:
- Add requirements for race-safe joins, room-card metadata, empty-state behavior, and random-selection policy.
- Decide whether rooms need generated labels/codes now; this is currently an open question.

### 8. Deployment expectations

The specs require local and hosted browser access with configurable base URL, but do not define the hosting model or protocol expectations.

Assumptions an implementer would make:
- Preferred stack/runtime/package manager.
- Whether WebSockets, SSE, or another realtime transport is expected.
- Required production hosting target.
- Whether HTTPS/TLS, reverse proxy support, and websocket proxying must be documented.
- How a local demo should expose a reachable LAN address.

Suggested improvements:
- Add concrete deployment acceptance: startup command, required env vars, health endpoint if desired, websocket/SSE support behind a proxy, and link generation examples for local and hosted modes.

## Cross-cutting gaps

- **Accessibility:** No keyboard, screen-reader, reduced-motion, or color-contrast requirements.
- **Responsive design:** Browser-based does not say desktop-only or mobile-friendly.
- **Error handling:** Many “informs the player” scenarios do not define copy, state recovery, or where the user lands next.
- **Security/privacy:** Private room links should probably use unguessable IDs. Rate limiting and abuse handling are not mentioned.
- **Observability:** No logging/debug expectations for demos or troubleshooting realtime issues.

## Recommended next spec changes

1. Add a dedicated `hangman-game-rules` spec with explicit rule decisions and edge-case scenarios.
2. Expand `room-based-multiplayer` with lifecycle, reconnect, leave, cleanup, and concurrent-join behavior.
3. Turn the presentation requirements into measurable acceptance criteria, including reduced-motion and readability.
4. Add word-list acceptance criteria for Dutch and English.
5. Clarify rematch consent and turn order.
6. Add deployment examples for local LAN and hosted base URLs.

These changes would reduce implementation guessing substantially while keeping the existing product direction intact.
