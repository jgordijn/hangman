import { GameEngine } from './game-engine';
import { RoomManager } from './room-manager';
import { SessionHub } from './session-hub';

/**
 * Process-wide singletons used by every transport adapter (the Bun
 * production WebSocket handler and the Vite dev-server plugin). Keeping
 * them here avoids instantiating the game state twice when both are
 * present and lets the dev plugin reuse the exact same hub the
 * production build would construct.
 */
const rooms = new RoomManager();
const engine = new GameEngine();
export const hub = new SessionHub(rooms, engine);
