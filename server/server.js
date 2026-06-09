import http from 'node:http';
import { createApp } from './app.js';

export function createServer(config) {
  const app = createApp(config);
  return http.createServer(app);
}
