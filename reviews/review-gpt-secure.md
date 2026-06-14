# Security review of OpenSpec specs

Date: 2026-06-14  
Scope: `openspec/` on the main branch only. Existing reports and `.worktrees/` were not reviewed.

## Executive summary

Based on the current OpenSpec specs, the app is **low sensitivity but not yet security-specified enough for safe internet hosting**.

The proposed hangman game intentionally avoids accounts, profiles, rankings, persistence, and databases, which reduces privacy and data-retention risk. However, it still exposes a public web application with public room discovery, private direct links, real-time multiplayer state, user actions, and hosted deployment. The specs currently describe product behavior well, but they do **not** define the security requirements needed to prevent common abuse: room enumeration, unauthorized joins, WebSocket hijacking/cross-site use, spam/DoS, state tampering, information leakage, unsafe deployment configuration, or XSS through future display names/labels.

Verdict: **acceptable for local demos if bound to trusted networks; not sufficient for public hosted deployment without additional security requirements.**

## Positive security properties in the specs

- **No user accounts or persistent profiles** are in scope, reducing credential, PII, and account-takeover risk.
- **Server-authoritative room and game state** is explicitly required, which is the right foundation for preventing client-side state tampering.
- **Private rooms are excluded from lobby and random join**, limiting accidental discovery.
- **Two-player room limit** is required, reducing some abuse in individual rooms.
- **Curated static word lists** avoid third-party word API supply-chain/runtime dependency and reduce unsafe user-generated content.
- **In-memory state only** limits long-term data exposure after restart.

## Main security gaps

### 1. Private room links are not specified as unguessable

Private rooms rely entirely on direct links, but the specs only require a unique room identifier. They do not require high-entropy, non-sequential, non-enumerable room IDs.

Impact: an attacker could enumerate or guess room URLs and join private games.

Recommended spec requirement:

- Room IDs used in URLs SHALL be generated with cryptographically strong randomness and enough entropy to resist guessing.
- The system SHALL not expose sequential/private room identifiers.
- Full/unavailable room responses SHOULD avoid leaking more room metadata than necessary.

### 2. No join authorization or player identity binding is defined

The specs define joining by URL and two-player occupancy, but not how the server knows that a later action belongs to the joined player.

Impact: a malicious client may spoof guesses, rematch requests, leave actions, or presence events for another player if actions are only keyed by room ID.

Recommended spec requirement:

- On join/create, the server SHALL issue an opaque per-player session token/cookie bound to that room membership.
- All room actions SHALL be authorized against server-side membership and active turn state.
- Player tokens SHALL be unguessable and not accepted for other rooms.

### 3. Real-time transport security is unspecified

The design requires real-time push updates, likely WebSockets or SSE, but does not specify origin validation, authentication, or secure transport.

Impact: cross-site WebSocket hijacking, unauthorized room action submission, or cleartext interception on hosted deployments.

Recommended spec requirement:

- Hosted deployments SHALL use HTTPS/WSS.
- WebSocket/SSE connections SHALL authenticate the room player session.
- The server SHALL validate allowed origins for browser-initiated real-time connections.
- Reconnect behavior SHALL revalidate membership before resuming access.

### 4. Abuse and denial-of-service controls are missing

Public room creation, random join, direct join, and guessing can be spammed. In-memory state makes resource exhaustion especially relevant.

Impact: attackers can fill memory with rooms, flood updates, disrupt lobbies, or brute-force room links.

Recommended spec requirement:

- Rate-limit room creation, join attempts, random-join attempts, and guesses by IP/session.
- Expire inactive waiting rooms and finished rooms after defined timeouts.
- Cap total active rooms and connections per deployment.
- Reject oversized payloads and malformed messages before processing.

### 5. Input validation is only specified for word lists, not player/API input

The specs validate word-list entries, but not room creation payloads, language/visibility values, guesses, room IDs, or future display labels.

Impact: malformed input can cause crashes, state corruption, XSS, or bypassed game rules.

Recommended spec requirement:

- Validate all client-supplied fields server-side.
- Guesses SHALL be normalized and restricted to valid single letters for the room language.
- Unknown visibility/language/status/action values SHALL be rejected.
- All displayed user-controlled strings SHALL be escaped/sanitized.

### 6. Secret word confidentiality is not stated

Server-authoritative gameplay is specified, but the specs do not explicitly forbid sending the full answer to clients before the round ends.

Impact: players can inspect network traffic or client state to cheat.

Recommended spec requirement:

- During an active round, clients SHALL receive only revealed letters and derived state, not the unrevealed full word.
- The answer MAY be revealed only after round completion.

### 7. Deployment hardening is underspecified

The hostable deployment spec covers browser reachability and base URL configuration, but not safe defaults.

Impact: local demos may accidentally bind publicly; hosted deployments may run without TLS, trusted proxy settings, or secure headers.

Recommended spec requirement:

- Local mode SHOULD default to loopback unless explicitly configured otherwise.
- Hosted mode SHALL require an explicit public base URL and secure origin.
- The app SHOULD emit safe HTTP headers such as `Content-Security-Policy`, `X-Content-Type-Options`, and clickjacking protection.
- Base URL configuration SHALL be validated to prevent malformed/generated phishing-style room links.

## Capability-by-capability assessment

| Capability | Security posture | Notes |
|---|---:|---|
| `room-based-multiplayer` | Weak/underspecified | Correctly server-authoritative, but missing room ID entropy, membership auth, rate limits, and real-time origin/auth controls. |
| `bilingual-word-selection` | Mostly safe | Curated lists are good. Add strict normalization and prevent leaking full words during active rounds. |
| `cartoon-game-presentation` | Medium | Mostly UI risk. Add XSS-safe rendering requirements for any future names, room labels, chat, or themed text. |
| `hostable-web-deployment` | Weak/underspecified | Needs TLS/WSS, safe bind defaults, base URL validation, proxy/header guidance, and capacity limits. |

## Recommended OpenSpec additions before public hosting

1. Add a security-focused requirement section to `room-based-multiplayer` covering unguessable room URLs, per-player membership tokens, and action authorization.
2. Add transport requirements to `hostable-web-deployment`: HTTPS/WSS for hosted mode, origin validation, and secure headers.
3. Add abuse controls: rate limits, room expiration, maximum active rooms/connections, and payload size limits.
4. Add server-side input validation requirements for all API/realtime messages.
5. Add explicit answer confidentiality: never send the full word before the round ends.
6. Add reconnection rules that preserve convenience without allowing identity takeover.

## Bottom line

The app has a good low-risk product shape for demos, but security is currently mostly implicit. The most important architectural decision—server-authoritative state—is already correct. To be secure enough for hosted internet play, the specs should explicitly require unguessable private links, authenticated room membership, real-time origin/session validation, TLS/WSS, rate limiting, input validation, and secret-word confidentiality.
