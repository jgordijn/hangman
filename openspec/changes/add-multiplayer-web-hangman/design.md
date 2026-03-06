## Context

This change introduces the first full product shape for the project: a browser-based multiplayer hangman game with public and private rooms, direct room links, random room joining, Dutch and English word sets, and a western comic-inspired presentation. The project currently has no existing implementation, so the design can optimize for a coherent first architecture rather than migration from a legacy system.

The game needs to work in two deployment modes:
- local laptop-hosted mode for development and in-person demos
- remotely hosted mode for internet-accessible play

The experience is intentionally social and demo-friendly. A player should be able to open the lobby, discover waiting rooms, create a public or private room, share a link, and play immediately with a second player. The presentation is a product requirement, not decorative polish, so animation and theme need to be designed into the UI rather than treated as a later skin.

## Goals / Non-Goals

**Goals:**
- Provide a single web application that includes lobby discovery, room management, and real-time two-player co-op gameplay.
- Support both public rooms for spontaneous play and private rooms for invite-only play.
- Support Dutch and English word lists selected at room creation time.
- Deliver a western comic-inspired presentation with ambient animation and expressive state feedback.
- Keep deployment simple enough that the same application can run on a laptop or on a hosted server.

**Non-Goals:**
- User accounts, friends lists, rankings, or persistent player profiles.
- Peer-to-peer networking between browsers.
- More than two active players in a room.
- Competitive or adversarial game modes.
- Native mobile or desktop clients.

## Decisions

### Decision: Use a single full-stack web application with a browser client and server-managed room state
The application will be delivered as one deployable web service with a browser frontend and a server runtime that owns room lifecycle and gameplay state.

**Rationale:**
- Matches the requirement to run locally on a laptop and later on a hosted server.
- Avoids peer-to-peer networking complexity and unreliable browser-to-browser coordination.
- Keeps room discovery, random join, direct links, and gameplay synchronization under one authority.

**Alternatives considered:**
- Peer-to-peer browser networking: rejected because public/private room discovery, direct-link joining, and reliable shared state are harder to coordinate.
- Split frontend and backend deployments: rejected for the first implementation because it adds deployment complexity without product benefit.

### Decision: Use server-authoritative room and game state with real-time push updates
Room creation, membership, current round state, guesses, and round outcomes will be stored and coordinated on the server. Clients will render the current state and send player actions to the server.

**Rationale:**
- Ensures both players always see the same room and round state.
- Simplifies random join and joinability rules because the server can determine which rooms are eligible.
- Prevents divergence between players when guesses happen at nearly the same time.

**Alternatives considered:**
- Client-authoritative host browser: rejected because the host closing or refreshing the page would make state ownership fragile.
- Polling-only synchronization: rejected because the game wants immediate shared feedback and animated responsiveness.

### Decision: Model rooms explicitly with visibility, status, and language metadata
Each room will have explicit metadata including a unique identifier, visibility (`public` or `private`), status (`waiting`, `playing`, `finished`), selected language, occupancy, and current game state.

**Rationale:**
- Supports lobby listings, random-room eligibility, shareable URLs, and rematch flow with a consistent room model.
- Lets the lobby display meaningful badges such as language and occupancy.
- Makes room lifecycle rules testable and easier to reason about.

**Alternatives considered:**
- Implicit room state inferred from client presence: rejected because joinability and replay rules become harder to express.

### Decision: Use curated static word lists packaged with the application
Dutch and English word banks will be curated as application-managed datasets loaded by the server at runtime.

**Rationale:**
- Gives consistent demo behavior without relying on external APIs.
- Keeps language quality under project control.
- Simplifies local use, hosted deployment, and testability.

**Alternatives considered:**
- Third-party word APIs: rejected because they add network dependency, less control over word quality, and more deployment risk.
- Free-form user-entered words: rejected because the desired experience is cooperative guessing from curated common words.

### Decision: Implement the visual experience with theme-driven UI, SVG/illustrated scene composition, and lightweight ambient animation
The western comic-inspired feel will be built through a consistent design system, illustrated scene elements, and subtle motion for props such as beams, ropes, signs, and dust effects.

**Rationale:**
- The visual identity is central to the product and should be supported by the architecture from the start.
- Lightweight animation can create a lively scene without turning the project into a full game-engine effort.
- SVG and CSS-capable motion are well suited to scalable, stylized UI scenes.

**Alternatives considered:**
- Purely static UI with late-stage theming: rejected because it would likely produce a generic application feel.
- Canvas-heavy animation engine: rejected for the first implementation because the game interaction model is UI-first rather than physics-heavy.

### Decision: Keep the first implementation stateless across restarts and in-memory at runtime
Room state and active games will exist in server memory only. Restarting the application will end active rooms.

**Rationale:**
- Fits demo usage and reduces complexity for the first implementation.
- Avoids introducing a database before the gameplay model is proven.
- Keeps laptop-hosted and remotely hosted operation simple.

**Alternatives considered:**
- Persisting rooms and rounds in a database: rejected initially because the product does not require recovery across restarts.

## Risks / Trade-offs

- **[Risk] In-memory room state is lost on server restart** → Mitigation: treat rooms as session-based, communicate unavailability clearly, and keep the first deployment single-instance.
- **[Risk] Real-time synchronization introduces connection edge cases** → Mitigation: use explicit room membership rules, server-authoritative state, and reconnect handling for brief client refreshes where feasible.
- **[Risk] Public lobby can feel empty during demos** → Mitigation: support private links in parallel and make room creation fast when no public rooms are available.
- **[Risk] Visual ambition can expand faster than implementation velocity** → Mitigation: define a thematic visual system early and prioritize the most visible animated elements first.
- **[Risk] Curated word lists can feel uneven across Dutch and English** → Mitigation: review and test word lists separately and keep them easy to revise.

## Migration Plan

1. Build the application as a single deployable service that can run locally with configurable host, port, and base URL.
2. Implement public/private room lifecycle, lobby discovery, direct links, random joining, and synchronized round state.
3. Add curated Dutch and English word banks and wire room language to round generation.
4. Layer the western comic-inspired presentation, ambient motion, and animated game feedback onto the core flows.
5. Validate the experience first in laptop-hosted mode and then in a hosted environment with public base URL configuration.

Rollback for early development is straightforward: if a deployment is unstable, stop the service and restart the previous build because there is no persistent state migration.

## Open Questions

- Should rooms expose optional display names, or should the UI rely on generated room labels and codes?
- How much reconnect tolerance should be provided if a player refreshes during an active round?
- Should rematch keep all room settings fixed, or should the host be allowed to change visibility or language between rounds?
- How strong should the western theme language be in copy and labels, given the desire for Lucky Luke-style energy without becoming overly gimmicky?
