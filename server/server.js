import http from 'node:http';
import { createApp } from './app.js';
import { attachSync } from './sync.js';
import { RoomManager } from './rooms.js';
import { createWordPicker } from './words.js';

export function createServer(config, options = {}) {
  const rooms = options.rooms ?? new RoomManager({ pickWord: createWordPicker() });
  const app = createApp({ rooms, baseUrl: config.baseUrl });
  const server = http.createServer(app);
  attachSync(server, { rooms, gracePeriodMs: options.gracePeriodMs });
  return server;
}
