# The Hanging Saloon

A browser-based multiplayer hangman game with public and private rooms, Dutch and English word lists, direct room links, random matchmaking, and a western comic presentation.

## Requirements

- Node.js 25+

## Run locally

```bash
npm start
```

Open the reported address in a browser.

## Configuration

The same build works locally and in hosted environments through environment variables:

- `HOST` — interface to bind to. Defaults to `0.0.0.0`.
- `PORT` — port to listen on. Defaults to `3000`.
- `BASE_URL` — advertised base URL used in shareable room links. Defaults to `http://localhost:<PORT>`.

Example local-network demo:

```bash
HOST=0.0.0.0 PORT=3000 BASE_URL=http://192.168.1.20:3000 npm start
```

Example hosted deployment:

```bash
HOST=0.0.0.0 PORT=3000 BASE_URL=https://hangman.example.com npm start
```

## Test

```bash
npm test
```
