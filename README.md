# 🤠 Saloon Hangman

A two-player, real-time, western comic-inspired hangman game for the browser.
Open a public table in the saloon, share a private link, or jump into a random
table — then take turns guessing letters in **Dutch** or **English**.

## Features

- Public lobby with joinable tables, **Create Table**, **Join by Link**, and **Join Random Table**
- Public *and* private (link-only) rooms, capped at two players
- Server-authoritative, synchronized co-op gameplay with **alternating turns**
- Dutch / English curated word lists chosen per room
- Round-end + **rematch** without leaving the table
- Western comic presentation: wanted-poster panels, a swaying gallows, drifting
  dust, animated reveals, and a Dalton-style striped outlaw

## Run it locally (laptop demo)

```bash
npm install
npm run build      # compiles the server (tsc) and bundles the client (esbuild)
npm start          # serves on http://localhost:3000
```

Open `http://localhost:3000`. To let another player on your network join, share
the table link shown in the waiting room. Advertise your LAN address so links
are reachable:

```bash
HOST=0.0.0.0 PORT=3000 BASE_URL=http://YOUR_LAN_IP:3000 npm start
```

## Run it hosted (remote play)

The **same build** runs on a server. Point `BASE_URL` at the public address so
shareable room links resolve over the internet:

```bash
PORT=8080 BASE_URL=https://hangman.example.com npm start
```

## Configuration

| Env var    | Default                | Purpose                                 |
| ---------- | ---------------------- | --------------------------------------- |
| `HOST`     | `0.0.0.0`              | Bind address                            |
| `PORT`     | `3000`                 | Listen port                             |
| `BASE_URL` | derived from host/port | Advertised base URL used for room links |

## Development

```bash
npm test           # run the test suite
npm run coverage   # run with coverage (100% on logic modules)
npm run typecheck  # type-check without emitting
npm run dev        # rebuild client and start the server with reload
```

State and rooms are kept in memory; restarting the server ends active rooms,
which suits demo usage and keeps the single deployable simple.
