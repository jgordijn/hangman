# 🤠 Hangman Saloon

A multiplayer web hangman game with a western comic-inspired presentation.

## Quick Start

```bash
# Install dependencies
npm install

# Run in development mode (client + server concurrently)
npm run dev

# Build for production
npm run build

# Start production server
npm start
```

## Features

- **Public & Private Rooms**: Create public rooms visible in the lobby, or private rooms shared by link only
- **Random Join**: Join a random available public room with one click
- **Bilingual Play**: Choose English 🇬🇧 or Dutch 🇳🇱 word sets per room
- **Real-time Multiplayer**: Server-authoritative synchronized gameplay via WebSockets
- **Alternating Turns**: Players take turns guessing letters
- **Rematch**: Play again without leaving the room
- **Western Comic Theme**: Dalton-inspired outlaw hangman with ambient animations
- **Shareable Links**: Direct room URLs work in both local and hosted deployments

## Configuration

Environment variables:

| Variable  | Default     | Description                              |
|-----------|-------------|------------------------------------------|
| `HOST`    | `0.0.0.0`   | Server bind address                      |
| `PORT`    | `4000`      | Server port                              |
| `BASE_URL`| auto        | Base URL for room link generation        |

For local demos:
```bash
PORT=4000 npm start
```

For hosted deployment:
```bash
HOST=0.0.0.0 PORT=4000 BASE_URL=https://your-domain.com npm start
```

## Tech Stack

- **Server**: Node.js, Express, Socket.IO
- **Client**: Vanilla TypeScript, Vite
- **Testing**: Vitest

## Architecture

The application runs as a single deployable web service:
- Express serves the static client build and API
- Socket.IO handles real-time game communication
- Room state is in-memory (session-based, no persistence)
- Server is authoritative for all game state
