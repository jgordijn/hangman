## 1. Application foundations

- [x] 1.1 Initialize the full-stack web application structure for a single deployable browser client and server runtime
- [x] 1.2 Add runtime configuration for host, port, and advertised base URL so room links work in both local and hosted deployments
- [x] 1.3 Define shared room, player, round, visibility, language, and game-state models used across the client and server

## 2. Multiplayer room backend

- [x] 2.1 Implement in-memory room lifecycle management for public and private rooms with waiting, playing, and finished states
- [ ] 2.2 Implement room creation and direct-link join flows with enforcement of the two-player room limit
- [ ] 2.3 Implement public lobby discovery so only eligible public waiting rooms are listed as joinable
- [ ] 2.4 Implement Join Random Room assignment for eligible public waiting rooms and no-availability handling
- [ ] 2.5 Implement server-authoritative real-time synchronization for room presence, guesses, round progress, and end-state updates

## 3. Word selection and game rules

- [ ] 3.1 Add curated Dutch and English word lists suitable for general hangman play
- [ ] 3.2 Implement room language selection during room creation and expose the configured language in room and lobby data
- [ ] 3.3 Implement round generation from the configured language word list with filtering against invalid or unsuitable entries
- [ ] 3.4 Implement shared guess processing, wrong-attempt tracking, win/loss detection, and duplicate-guess handling for a room
- [ ] 3.5 Implement rematch behavior so a room can start a new round while preserving the selected language
- [ ] 3.6 Enforce alternating turns so only the active player can submit the next guess and the turn passes after each valid guess


## 4. Multiplayer user interface

- [ ] 4.1 Build the main lobby screen with public room listing, Create Room, Join Room by link, and Join Random Room actions
- [ ] 4.2 Build the room-creation flow with visibility and language selection before a room becomes joinable
- [ ] 4.3 Build the waiting-room experience showing join status, room link sharing, and transition into gameplay when the second player joins
- [ ] 4.4 Build the active gameplay screen with shared puzzle state, guessed letters, wrong-attempt progress, and synchronized status messaging
- [ ] 4.5 Build the round-end and rematch flow so players can replay without leaving the room
- [ ] 4.6 Add a leave-table action so a player can return to the saloon from an active or waiting table


## 5. Western comic presentation and animation

- [ ] 5.1 Create the western comic-inspired visual system for typography, color, panels, buttons, and themed room cards
- [ ] 5.2 Implement the illustrated hangman scene with subtle ambient motion such as swaying beams, ropes, signs, or dust effects
- [ ] 5.3 Add animated feedback for correct guesses, wrong guesses, lobby interactions, and win/loss result states
- [ ] 5.4 Restyle the hanging character as a Dalton-inspired western-comic outlaw while keeping the scene readable during animation


## 6. Deployment and validation

- [ ] 6.1 Package the application so the same build can run on a laptop for demos and on a hosted server for remote access
- [ ] 6.2 Verify shareable room links work correctly in both local-network and hosted deployment configurations
- [ ] 6.3 Validate the end-to-end flows for public rooms, private rooms, random join, bilingual play, and rematch behavior
