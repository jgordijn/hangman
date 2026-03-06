# Multiplayer Web Hangman

A western comic-inspired co-op hangman game with public and private rooms, bilingual word lists, and real-time multiplayer.

## Features

- Public lobby with waiting-room discovery
- Public and private rooms with shareable room URLs
- Join random room for spontaneous matches
- Dutch and English curated word lists
- Real-time synchronized guessing with rematch flow
- Single deployable Node.js web service

## Run locally

```bash
npm install
npm start
```

Environment variables:

- `HOST` - interface to bind the server to (default: `0.0.0.0`)
- `PORT` - server port (default: `3000`)
- `BASE_URL` - optional advertised base URL for generated room links
- `ROOM_TTL_MS` - optional cleanup timeout for inactive rooms

Open `http://localhost:3000` or the configured host address.

## Test

```bash
npm test
```
