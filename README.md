# 🤠 Gallows Gulch — Wild West Hangman

A two-player, real-time multiplayer hangman game with a western comic-inspired
look. Two outlaws take alternating shots at the same word; six misses and the
Dalton-style outlaw swings. Play in **Nederlands** or **English**, in public
saloon tables or private invite-only rooms.

## Features

- **Public lobby** of joinable rooms, **private** invite-only rooms, **Join
  Random Room** matchmaking, and **direct shareable room links**.
- **Server-authoritative** two-player co-op: shared word state, synchronized
  guesses, wrong-attempt count, and alternating turns.
- **Dutch & English** curated word lists, chosen per room.
- **Rematch** without leaving the table; **leave** to return to the saloon.
- Western comic presentation: swaying gallows, drifting dust, a striped-prison
  outlaw, and animated correct/wrong/win/loss feedback.

## Tech stack

- **Server:** Node + native `ws` WebSockets, authoritative in-memory room state.
- **Client:** React + Vite, SVG/CSS animation.
- **Shared:** pure TypeScript domain models, game logic, word selection and the
  client/server message protocol.
- **Tests:** Vitest (+ Testing Library). 100% coverage on all shared + server
  logic.

## Running locally (laptop demo)

```bash
npm install
npm run build      # builds the client and bundles the server
npm start          # serves the whole app on http://localhost:3000
```

Then open <http://localhost:3000>. Share a room link with someone on the same
network using your machine's LAN address, for example:

```bash
HOST=0.0.0.0 PORT=3000 BASE_URL=http://192.168.1.50:3000 npm start
```

### Development with hot reload

```bash
npm run dev        # Vite client on :5173 (proxying API/WS) + tsx server on :3000
```

## Hosted deployment

Build once, then run the bundled server with the public address configured so
that shared room links resolve correctly for remote players:

```bash
npm run build
HOST=0.0.0.0 PORT=8080 BASE_URL=https://hangman.example.com npm start
```

| Variable   | Purpose                                          | Default                 |
| ---------- | ------------------------------------------------ | ----------------------- |
| `HOST`     | Address the server binds to                      | `0.0.0.0`               |
| `PORT`     | Port the server listens on                       | `3000`                  |
| `BASE_URL` | Public base URL advertised in shareable links    | derived from host/port  |

State is in-memory and single-instance: restarting the server ends active rooms.

## Testing

```bash
npm test           # run the suite
npm run coverage   # enforce 100% coverage on shared + server logic
npm run typecheck  # strict TypeScript check
```

## Project layout

```
src/shared/   domain models, game logic, words, client/server protocol (pure)
src/server/   room store, game server orchestration, ws/http entrypoint
src/client/   React app: lobby, room, gameplay, hangman scene, theme
test/         mirrors src/ — Vitest unit + UI tests
```
