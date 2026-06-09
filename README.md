# The Word Gallows

A two-player cooperative hangman game with a western comic look: public and
private tables, shareable room links, random matchmaking, Dutch and English
word sets, and a Dalton-style outlaw on the rope.

## Requirements

- Node.js 20 or newer (no build step; the client is served as-is)

## Run it on a laptop (demo mode)

```sh
npm install
npm start
```

Open http://localhost:3000. To let a second player on the same network join,
advertise an address they can reach:

```sh
HOST=0.0.0.0 BASE_URL=http://<your-lan-ip>:3000 npm start
```

Room links shown in the game then use that base URL.

## Run it on a hosted server

The same build runs hosted — configure the public base URL so shared room
links point at the public address:

```sh
PORT=8080 BASE_URL=https://hangman.example.com npm start
```

| Variable   | Default                 | Purpose                                  |
| ---------- | ----------------------- | ---------------------------------------- |
| `HOST`     | `0.0.0.0`               | Interface the server binds to            |
| `PORT`     | `3000`                  | Port the server listens on               |
| `BASE_URL` | `http://localhost:PORT` | Public address used in shareable links   |

Or with Docker:

```sh
docker build -t word-gallows .
docker run -p 8080:3000 -e BASE_URL=https://hangman.example.com word-gallows
```

Note: room state lives in memory. Restarting the server ends active tables,
and the deployment should run as a single instance.

## Development

```sh
npm test   # runs the full suite with 100% coverage enforcement
```
