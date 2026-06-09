import { describe, it, expect, afterEach } from 'vitest';
import { createServer } from '../server/server.js';
import { loadConfig } from '../server/config.js';

let server;

afterEach(() => {
  server?.close();
});

describe('http server', () => {
  it('serves the application over a real socket', async () => {
    server = createServer(loadConfig({}));
    await new Promise((resolve) => server.listen(0, resolve));
    const { port } = server.address();
    const res = await fetch(`http://localhost:${port}/health`);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: 'ok' });
  });
});
