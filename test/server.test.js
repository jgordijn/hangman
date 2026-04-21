const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert');
const request = require('supertest');
const { app } = require('../server');
const { rooms } = require('../src/rooms');

describe('API', () => {
  beforeEach(() => {
    rooms.clear();
  });

  it('GET /api/health returns ok', async () => {
    const res = await request(app).get('/api/health');
    assert.strictEqual(res.status, 200);
    assert.deepStrictEqual(res.body, { status: 'ok' });
  });

  it('POST /api/rooms creates a room', async () => {
    const res = await request(app)
      .post('/api/rooms')
      .send({ visibility: 'public', language: 'english', hostName: 'Alice' });
    assert.strictEqual(res.status, 201);
    assert.ok(res.body.room.id);
    assert.ok(res.body.player.id);
    assert.strictEqual(res.body.room.visibility, 'public');
    assert.ok(res.body.joinUrl.includes(res.body.room.id));
  });

  it('POST /api/rooms rejects invalid visibility', async () => {
    const res = await request(app)
      .post('/api/rooms')
      .send({ visibility: 'secret', language: 'english' });
    assert.strictEqual(res.status, 400);
    assert.ok(res.body.error);
  });

  it('POST /api/rooms rejects invalid language', async () => {
    const res = await request(app)
      .post('/api/rooms')
      .send({ visibility: 'public', language: 'french' });
    assert.strictEqual(res.status, 400);
    assert.ok(res.body.error);
  });

  it('GET /api/lobby returns public waiting rooms', async () => {
    await request(app)
      .post('/api/rooms')
      .send({ visibility: 'public', language: 'english', hostName: 'Alice' });
    await request(app)
      .post('/api/rooms')
      .send({ visibility: 'private', language: 'english', hostName: 'Bob' });

    const res = await request(app).get('/api/lobby');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.rooms.length, 1);
  });

  it('GET /api/rooms/:id returns a room', async () => {
    const create = await request(app)
      .post('/api/rooms')
      .send({ visibility: 'public', language: 'english', hostName: 'Alice' });
    const roomId = create.body.room.id;

    const res = await request(app).get(`/api/rooms/${roomId}`);
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.room.id, roomId);
    assert.strictEqual(res.body.room.playerCount, 1);
  });

  it('GET /api/rooms/:id returns 404 for missing room', async () => {
    const res = await request(app).get('/api/rooms/nonexistent');
    assert.strictEqual(res.status, 404);
  });

  it('POST /api/rooms/:id/join adds a player and starts game', async () => {
    const create = await request(app)
      .post('/api/rooms')
      .send({ visibility: 'public', language: 'english', hostName: 'Alice' });
    const roomId = create.body.room.id;

    const res = await request(app)
      .post(`/api/rooms/${roomId}/join`)
      .send({ playerName: 'Bob' });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.room.players.length, 2);
    assert.strictEqual(res.body.room.status, 'playing');
    assert.ok(res.body.room.currentRound);
  });

  it('POST /api/rooms/:id/join rejects full room', async () => {
    const create = await request(app)
      .post('/api/rooms')
      .send({ visibility: 'public', language: 'english', hostName: 'Alice' });
    const roomId = create.body.room.id;

    await request(app)
      .post(`/api/rooms/${roomId}/join`)
      .send({ playerName: 'Bob' });

    const res = await request(app)
      .post(`/api/rooms/${roomId}/join`)
      .send({ playerName: 'Charlie' });
    assert.strictEqual(res.status, 400);
  });

  it('POST /api/rooms/join-by-code joins by code', async () => {
    const create = await request(app)
      .post('/api/rooms')
      .send({ visibility: 'public', language: 'english', hostName: 'Alice' });
    const code = create.body.room.code;

    const res = await request(app)
      .post('/api/rooms/join-by-code')
      .send({ code, playerName: 'Bob' });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.room.code, code);
  });

  it('POST /api/rooms/join-by-code returns 404 for bad code', async () => {
    const res = await request(app)
      .post('/api/rooms/join-by-code')
      .send({ code: 'ZZZZZZ', playerName: 'Bob' });
    assert.strictEqual(res.status, 404);
  });

  it('POST /api/rooms/join-random assigns to a public room', async () => {
    await request(app)
      .post('/api/rooms')
      .send({ visibility: 'public', language: 'english', hostName: 'Alice' });

    const res = await request(app)
      .post('/api/rooms/join-random')
      .send({ playerName: 'Bob' });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.room.players.length, 2);
  });

  it('POST /api/rooms/join-random returns 404 when no rooms', async () => {
    const res = await request(app)
      .post('/api/rooms/join-random')
      .send({ playerName: 'Bob' });
    assert.strictEqual(res.status, 404);
  });

  it('POST /api/rooms/:id/leave removes player', async () => {
    const create = await request(app)
      .post('/api/rooms')
      .send({ visibility: 'public', language: 'english', hostName: 'Alice' });
    const roomId = create.body.room.id;
    const playerId = create.body.player.id;

    const res = await request(app)
      .post(`/api/rooms/${roomId}/leave`)
      .send({ playerId });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.room, null);
  });

  it('GET / serves the SPA', async () => {
    const res = await request(app).get('/');
    assert.strictEqual(res.status, 200);
    assert.ok(res.text.includes('<!DOCTYPE html>'));
  });
});
