# Hangman Saloon

A western-comic-inspired multiplayer hangman game. Two players, one rope, a curated Dutch or English word list, and a link you can share.

## Stack

- **Runtime & package manager:** [Bun](https://bun.sh)
- **Framework:** [SvelteKit](https://kit.svelte.dev) (Svelte 5) with `svelte-adapter-bun`
- **Language:** TypeScript
- **Styling:** Tailwind CSS
- **Testing:** Vitest (unit + component) + Playwright (end-to-end)

## Development

```bash
bun install
bun run dev        # starts the dev server on http://localhost:5173
bun run test       # unit & component tests
bun run test:e2e   # Playwright end-to-end tests
bun run check      # svelte-check + TypeScript
```

## Build & run (local or hosted)

```bash
bun run build
bun run start      # serves the built app on $HOST:$PORT
```

See `.env.example` for runtime configuration (`HOST`, `PORT`, `PUBLIC_BASE_URL`).
