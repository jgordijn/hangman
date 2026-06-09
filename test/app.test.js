import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../server/app.js';

describe('application skeleton', () => {
  it('serves the browser client at the root URL', async () => {
    const app = createApp();
    const res = await request(app).get('/');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/html');
    expect(res.text).toContain('hangman');
  });

  it('reports health for deployment checks', async () => {
    const app = createApp();
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('serves a direct room URL with the same client shell', async () => {
    const app = createApp();
    const res = await request(app).get('/room/abc123');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/html');
  });
});

describe('shared modules served to the browser', () => {
  it('exposes shared code under /shared for the client to import', async () => {
    const app = createApp();
    const res = await request(app).get('/shared/models.js');
    expect(res.status).toBe(200);
    expect(res.text).toContain('VISIBILITY');
  });
});
