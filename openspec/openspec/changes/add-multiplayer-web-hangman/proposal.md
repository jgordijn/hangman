## Why

This is a greenfield project intended from the start to be a distinctive multiplayer web hangman game. The goal is to create a demo-friendly experience that is easy to launch, easy to share, visually memorable, and flexible enough to support both spontaneous public matchmaking and direct private invites.

## What Changes

- Introduce a browser-based lobby that shows public rooms waiting for a second player, lets players create new rooms, and supports joining a listed room directly.
- Introduce a Join Random Room flow that places a player into an available public waiting room when one exists.
- Introduce room visibility options so a host can create either a public room, which appears in the lobby and can be joined randomly, or a private room, which is hidden from the lobby and only joinable through a direct link.
- Introduce two-player cooperative gameplay where both players participate in the same hangman round and see the same shared game outcome in real time.
- Introduce room setup options for selecting Dutch or English before starting a game, with the system choosing from a curated list of common words in the selected language.
- Introduce a western comic-inspired presentation with playful, polished UI and subtle ambient animation so scene elements such as beams, ropes, signs, or other props feel gently alive during play.
- Introduce support for running the game locally during development and demos while also supporting deployment to a hosted server that both parties can access remotely.
- Introduce room end-state and replay flow so players can finish a round and start another game without leaving the room.

## Capabilities

### New Capabilities
- `room-based-multiplayer`: Public and private room creation, lobby room discovery, random room joining, direct-link joins, synchronized two-player co-op gameplay, and replay within the same room.
- `bilingual-word-selection`: Choosing Dutch or English per room and drawing game words from curated common-word lists for the selected language.
- `cartoon-game-presentation`: Rendering the game with a western comic-inspired visual style, animated scene elements, and a polished multiplayer game interface.
- `hostable-web-deployment`: Running the application as a web service that works both on a local laptop for demos and on a remotely reachable hosted server.

### Modified Capabilities
- None.

## Impact

- Establishes a realtime multiplayer room model with public discovery, private links, and random matchmaking behavior.
- Requires initial browser UI for lobby, room creation, waiting room, active game, replay states, and room visibility controls.
- Requires a server-side game/session layer for room lifecycle, player presence, state synchronization, room discovery, random assignment, and shareable room URLs.
- Requires word-list management for Dutch and English common words.
- Requires animation and visual design work for the western comic-inspired presentation layer.
- Requires deployment/runtime support for both local hosting and remote hosted access.

