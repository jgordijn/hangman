# Gallows Gulch

A two-player, western comic-inspired multiplayer hangman game. One deployable
web service serves the browser client and coordinates real-time rooms over
WebSockets.

## Stack

- **shared/** — TypeScript models and the client/server message protocol
- **server/** — Express + `ws`, in-memory room lifecycle and game rules
- **client/** — React + Vite, SVG/CSS western presentation

## Develop

```bash
npm install
npm run dev
```

`npm run dev` runs the API/WebSocket server (port 3000) and the Vite dev server
(port 5173, proxying `/api` and `/ws`). Open http://localhost:5173.

Run the tests and type checks:

```bash
npm test
npm run typecheck
```

## Build and run (single deployable)

```bash
npm run build      # builds the client bundle and the server bundle
npm start          # serves the built client + WebSocket API on PORT
```

The same build runs on a laptop for demos and on a hosted server.

### Configuration

| Variable    | Default        | Purpose                                                        |
| ----------- | -------------- | -------------------------------------------------------------- |
| `PORT`      | `3000`         | Port the server listens on                                     |
| `HOST`      | `0.0.0.0`      | Interface to bind                                              |
| `BASE_URL`  | _(from Host)_  | Advertised base URL for shareable room links                   |
| `CLIENT_DIR`| `client/dist`  | Directory of the built browser client                          |

- **Local network demo:** leave `BASE_URL` unset. Room links are built from the
  address each player used to reach the server (e.g. `http://192.168.1.20:3000`),
  so a code shared on the LAN resolves correctly.
- **Hosted deployment:** set `BASE_URL` to the public URL (e.g.
  `https://gulch.example`) so shared room links work over the internet, even
  behind a reverse proxy that sets `X-Forwarded-Proto`.

## How to play

Open the saloon, then **Create Room** (choose public/private and Dutch/English),
**Join Random Room**, or paste a room code/link. Share your room link with a
friend; once they sit down, the round begins. Players take alternating turns
guessing letters against the same shared word. Win or lose together, then
**Play Again** without leaving the table.
