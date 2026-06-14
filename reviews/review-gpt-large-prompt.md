# OpenSpec UI Implementation Requirements Review

Reviewed change: `openspec/changes/add-multiplayer-web-hangman`

Sources reviewed:
- `proposal.md`
- `design.md`
- `tasks.md`
- `specs/room-based-multiplayer/spec.md`
- `specs/bilingual-word-selection/spec.md`
- `specs/cartoon-game-presentation/spec.md`
- `specs/hostable-web-deployment/spec.md`

Scope of this review: user-facing implementation requirements, screen by screen and action by action. This is not a logic-only consistency review.

## Executive summary

The OpenSpec defines the product flows clearly at a capability level, but many user actions are underspecified at the UI-control and input-modality level. The biggest gaps are:

1. **Gameplay guessing has no specified UI representation.** The spec says players submit letter guesses, duplicate guesses are handled, and out-of-turn guesses are rejected, but it does not say whether guessing uses an on-screen keyboard, text field, physical keyboard, submit button, clickable letters, or some combination.
2. **Turn state is underspecified in the UI.** The spec requires alternating turns, but does not require visible turn indicators, disabled input for the inactive player, active-player affordances, or mobile/desktop behavior.
3. **Join-by-link and link sharing are underspecified.** The spec requires direct links and a lobby “Join Room by link” action, but does not define whether the lobby has a text field, paste button, URL parser, browser address-only flow, copy-link button, native share button, or validation feedback.
4. **Rematch is underspecified.** The spec says players choose to play again, but not whether one or both players must confirm, what button exists, what waiting/disabled state appears, or how disagreement is handled.
5. **Leave-table action is underspecified.** The task requires it, but the spec does not define the visible control, placement, confirmation behavior, or effects on the other player.
6. **Accessibility and input modality requirements are mostly absent.** There are no requirements for keyboard navigation, focus states, ARIA/live announcements for realtime updates, screen-reader labels, reduced motion, touch targets, or physical keyboard support.
7. **Mobile support is implicit only through “browser-accessible”.** The spec does not state responsive layouts, mobile-specific controls, touch behavior, virtual keyboard avoidance, or share-sheet behavior.

## Screen-by-screen findings

### 1. Browser entry / lobby screen

Specified:
- Players access the application from a browser.
- The main lobby displays eligible public waiting rooms.
- The lobby includes Create Room, Join Room by link, and Join Random Room actions.
- Public room entries show configured language.
- Public room entries and primary actions should be themed and visually prominent.

Missing or unclear:
- Whether the lobby has a refresh action, auto-updates only, or both.
- How a listed room is joined: clicking the room card, a “Join” button, or another control.
- What empty lobby state is shown when there are no rooms.
- What loading state appears while rooms are fetched.
- What error state appears if lobby discovery fails.
- How “Join Room by link” is represented: text field, paste field, modal, browser address bar only, or link button.
- How invalid, expired, malformed, full, or already-started room links are validated in the lobby flow.
- Desktop vs mobile layout and touch behavior.
- Keyboard access to room cards and primary actions.

### 2. Room creation screen / flow

Specified:
- Host can create a room by choosing visibility and language before the room becomes joinable.
- Visibility options are Public and Private.
- Language options are Dutch and English.

Missing or unclear:
- Whether Create Room opens a modal, separate page, inline panel, or wizard.
- Required controls for visibility: radio buttons, segmented control, dropdown, cards, etc.
- Required controls for language: radio buttons, dropdown, cards, etc.
- Defaults: whether Public/Private or Dutch/English are preselected.
- Whether a final “Create” button exists and when it is enabled.
- Whether users can cancel/back out.
- Validation feedback when required settings are missing.
- Loading/disabled state while the room is being created.
- Error feedback if creation fails.
- Mobile layout and touch target requirements.
- Keyboard focus order and accessible names for the options.

### 3. Waiting room / table screen

Specified:
- Waiting room shows join status.
- Waiting room includes room link sharing.
- Room view shows configured language.
- The game scene may show ambient motion during waiting.
- The view transitions into gameplay when the second player joins.
- A player can leave the table and return to the saloon.

Missing or unclear:
- The exact visible join status text and whether occupancy is shown as `1/2`.
- How room link sharing is represented: visible URL, Copy Link button, native Share button, QR code, etc.
- Feedback after copying/sharing a link.
- Error feedback if copy/share fails.
- Whether private rooms emphasize that they are link-only.
- Visible control for Leave Table / Return to Saloon.
- Whether leaving requires confirmation.
- What happens to the room if the host leaves while waiting.
- What the remaining player sees if the other player leaves.
- Mobile share behavior vs desktop copy behavior.
- Keyboard and screen-reader behavior for live join-status updates.

### 4. Direct-link join screen / route

Specified:
- Every room has a direct room URL.
- A guest opening a direct link for a room with one open slot joins without using the lobby.
- Full rooms reject additional join attempts and inform the player that the room is unavailable.

Missing or unclear:
- Whether opening a valid link shows a preview/confirm screen or immediately joins.
- Error screen design for full, missing, expired, invalid, private full, or started rooms.
- Whether rejected users can return to lobby via a visible link/button.
- Whether full/started rooms are treated differently in the message.
- Loading state while resolving a link.
- Mobile deep-link behavior is browser-only but not described.
- Accessibility for route-level error messages and navigation back to lobby.

### 5. Active gameplay screen

Specified:
- Both players see shared word progress, wrong-attempt count, game status, and guess history in real time.
- Correct and incorrect guesses update both players immediately.
- Only the active player can submit the next letter guess.
- Turn passes after each valid non-duplicate guess if the round does not end.
- Out-of-turn guesses are rejected and indicate whose turn is active.
- Duplicate-guess handling exists.
- Game uses western comic-inspired controls/status elements.
- Correct guesses, wrong guesses, and round-end outcomes get animated feedback.
- Leave-table action exists from active table.

Missing or unclear:
- **Primary gap:** no specified guessing control or input method.
  - No requirement for on-screen alphabet keyboard.
  - No requirement for physical keyboard support.
  - No requirement for a text field and Submit button.
  - No requirement for touch/click letter buttons.
- No specification of letter normalization: uppercase/lowercase, accents, Dutch characters, non-letter input.
- No maximum/minimum input requirements for a guess.
- No UI behavior for duplicate letters: disabled previous letters, validation message, shake animation, etc.
- No UI behavior for inactive player: controls disabled, hidden, read-only, or clickable-but-rejected.
- No disabled state for already-guessed letters.
- No disabled state while a guess request is in flight.
- No feedback for network errors or stale turn state.
- No exact turn indicator requirement beyond rejection message.
- No requirement that realtime updates be announced to assistive technology.
- No mobile-specific input design; physical keyboard is unavailable on many mobile contexts unless using text fields.
- No desktop-specific keyboard shortcut behavior.
- No focus management after submitting a guess.
- No leave-table control placement or behavior during active game.

### 6. Round-end / rematch screen

Specified:
- Round ends in win or loss.
- Interface presents distinct animated result state.
- Players can start another round from the same room.
- Rematches preserve the room language.

Missing or unclear:
- Visible control for rematch: “Play Again” button, modal, banner action, etc.
- Whether one player can start the rematch alone or both players must choose to play again.
- If both must choose, the waiting-for-other-player state is not specified.
- Disabled state after one player clicks Play Again.
- Whether the inactive/other player can decline or leave instead.
- What happens if one player disconnects/leaves at end state.
- Whether the previous word is revealed on loss.
- Whether guessed letters and wrong attempts remain visible in the result state.
- Whether a Leave/Return to Saloon action remains available.
- Mobile and desktop rematch control behavior.
- Keyboard focus after round end and accessibility announcement for win/loss.

## User-action matrix

| Actor | State | Screen | Action | Required UI control | Input data | Validation | Disabled states | Feedback |
|---|---|---|---|---|---|---|---|---|
| Any player | App available | Browser / entry | Open application | Browser URL/address/navigation | Deployment address | Address must reach local or hosted deployment | Not specified | Lobby loads; errors not specified |
| Any player | Lobby loaded | Lobby | View public rooms | Room list / themed room cards | None | Only public waiting rooms with open slots shown | Full/started/private rooms hidden | Room cards show language; empty/loading/error states unspecified |
| Any player | Lobby loaded | Lobby | Join listed public room | **Unspecified**: room card click vs Join button | Selected room | Room must still be waiting and have open slot | Full/started rooms removed, but race-condition disabled state unspecified | Joins room; rejection feedback if room fills during click unspecified |
| Any player | Lobby loaded | Lobby | Start create-room flow | Create Room action/button | None | None specified | Disabled/loading state unspecified | Creation UI appears; modality unspecified |
| Host | Creating room | Room creation | Select visibility | **Partially specified**: Public/Private selection; control type unspecified | Public or Private | Required before room joinable | Missing/invalid disabled state unspecified | Selected option visible; helper text unspecified |
| Host | Creating room | Room creation | Select language | **Partially specified**: Dutch/English selection; control type unspecified | Dutch or English | Required before room joinable | Missing/invalid disabled state unspecified | Selected language visible; helper text unspecified |
| Host | Creating room | Room creation | Submit room creation | **Unspecified** final create control | Visibility + language | Both settings valid; server can create room | Should disable during submit, but unspecified | Enters waiting room; creation failure feedback unspecified |
| Host | Creating room | Room creation | Cancel/back out | **Unspecified** | None | None specified | Not specified | Returns to lobby; not specified |
| Any player | Lobby loaded | Lobby | Join random room | Join Random Room action/button | None | Eligible public waiting room must exist | Disabled when none available is not specified; spec instead says action informs no availability | Joins eligible room or “no public rooms available” message; exact UI unspecified |
| Any player | Lobby loaded | Lobby | Join room by link | **Unspecified** despite task mention | URL, code, or pasted link? | Must identify room; room must be joinable | Invalid/full/started disabled states unspecified | Joins room or shows validation error; exact messages/control unspecified |
| Guest | Has direct link | Browser / direct room route | Open direct room link | Link / browser URL | Room URL | Room exists and has one open slot | Full rooms reject; started/missing/expired states unspecified | Joins room or unavailable message; error screen unspecified |
| Host | Waiting alone | Waiting room | Share room link | **Unspecified**: visible URL, Copy button, Share button, QR, etc. | Room URL | URL generated from deployment base URL | Copy/share disabled/failure states unspecified | Link available; copy/share confirmation unspecified |
| Any player | Waiting room | Waiting room | Wait for second player | Passive realtime update | None | Second player joins | Not applicable | Join status updates; live announcement unspecified |
| Any player | Waiting room | Waiting room | Leave table / return to saloon | **Unspecified** leave control | None | Player is in active or waiting table | Disabled/confirm state unspecified | Player returns to saloon; other-player/room impact unspecified |
| Both players | Two players present | Waiting/game transition | Start active round | Automatic transition implied | None | Room has two players | Manual start control not specified; if automatic, no control | Gameplay screen appears; transition feedback unspecified |
| Active player | Active round, own turn | Gameplay | Submit a letter guess | **Unspecified critical gap**: on-screen keyboard, text field, physical keyboard, submit button, etc. | One letter | Must be active player; non-duplicate; valid letter; round active | Already-guessed/invalid/in-flight disabled states unspecified | Correct/wrong animation; shared state updates; input-specific errors unspecified |
| Inactive player | Active round, other player's turn | Gameplay | Attempt out-of-turn guess | **Unspecified because guess control itself is unspecified** | Letter | Rejected because not active turn | Required disabled/hidden behavior unspecified | Indicates whose turn is active; exact feedback unspecified |
| Active player | Active round | Gameplay | Submit duplicate guess | **Unspecified because guess control itself is unspecified** | Already-guessed letter | Duplicate rejected/handled | Already-guessed letters should likely be disabled, but unspecified | Duplicate feedback unspecified |
| Active player | Active round | Gameplay | Submit invalid input | **Unspecified** | Non-letter, multiple chars, accent, empty, etc. | Input validity rules not specified | Invalid controls/states unspecified | Validation/error feedback unspecified |
| Either player | Active round | Gameplay | Observe other player's guess | Passive realtime update | None | Server update received | Not applicable | Word/wrong count/history updates; assistive live announcement unspecified |
| Either player | Active round | Gameplay | Leave table / return to saloon | **Unspecified** leave control | None | Player is in active table | Disabled/confirm state unspecified | Player returns to saloon; room/other-player behavior unspecified |
| Either/both players | Round ended | Round-end screen | View win/loss result | Result panel/state | None | Round status ended | Not applicable | Distinct animated result; word reveal/details unspecified |
| Either/both players | Round ended | Round-end screen | Start rematch / play again | **Unspecified**: button? one-click? both confirm? | Intent to replay | Round ended; same room; preserve language | Disabled/waiting-for-other-player state unspecified | New round starts; consent/waiting/error feedback unspecified |
| Either player | Round ended | Round-end screen | Leave table / return to saloon | **Unspecified** leave control | None | Player is in finished room | Disabled/confirm state unspecified | Returns to saloon; other-player impact unspecified |

## Rows with unspecified required UI control or input method

The following matrix rows explicitly need UI-control/input-method requirements added:

1. Join listed public room from lobby.
2. Visibility selection control in room creation.
3. Language selection control in room creation.
4. Final room creation submit control.
5. Cancel/back control in room creation.
6. Join room by link from lobby.
7. Share room link from waiting room.
8. Leave table / return to saloon from waiting room.
9. Active round start if not purely automatic.
10. Submit a letter guess.
11. Attempt out-of-turn guess.
12. Submit duplicate guess.
13. Submit invalid guess input.
14. Leave table / return to saloon from gameplay.
15. Start rematch / play again.
16. Leave table / return to saloon from round-end.

## Recommended implementation requirements to add

Add explicit UI requirements for the following areas.

### Gameplay input and turn state

- Define the canonical guess input UI, for example:
  - an on-screen A-Z alphabet keyboard available on both mobile and desktop;
  - optional physical keyboard shortcuts on desktop;
  - no free-text field unless explicitly desired.
- Require the active player’s available letter buttons to be enabled.
- Require inactive player guess controls to be disabled or read-only with visible text such as “Waiting for Jeroen’s turn”.
- Require already-guessed letters to be visibly disabled for both players.
- Require duplicate and invalid guesses to produce clear validation feedback if they can be attempted.
- Define handling for Dutch/English alphabets, accents, uppercase/lowercase, and non-letter keys.
- Require focus states and keyboard operation for every guess control.
- Require ARIA/live announcements for turn changes, correct/wrong guesses, and round end.

### Lobby and joining

- Define whether room cards are clickable, include a Join button, or both.
- Define empty, loading, stale, and failure states for the room list.
- Define the Join Room by Link control: paste text field + Join button, code entry, or browser URL only.
- Define validation for malformed links, nonexistent rooms, full rooms, and started rooms.
- Define mobile layout for room cards and primary actions.

### Room creation

- Define room creation as modal/page/panel.
- Define exact controls for visibility and language.
- Define defaults or require explicit selection.
- Define final Create button enablement and loading/error states.
- Define cancel/back behavior.

### Waiting room and sharing

- Define visible room link display.
- Define Copy Link and/or Share controls.
- Define copy/share success and failure feedback.
- Define waiting status text and occupancy display.
- Define what happens when a player leaves while waiting.

### Rematch and leaving

- Define whether rematch requires one player or both players to choose Play Again.
- Define the visible Play Again control and waiting state.
- Define Leave Table control placement on waiting, active, and finished screens.
- Define whether leaving an active round abandons the room, converts the remaining player to waiting, ends the round, or removes the room.

### Accessibility, mobile, and desktop behavior

- Require all actions to be reachable by keyboard and pointer.
- Define focus order and focus movement after navigation, submit, errors, and round end.
- Require visible focus indicators.
- Require touch target sizes for mobile.
- Require responsive layouts for lobby, creation, waiting, gameplay, and result screens.
- Require reduced-motion support for ambient and result animations.
- Require screen-reader accessible names for themed controls whose visual labels may be decorative.
