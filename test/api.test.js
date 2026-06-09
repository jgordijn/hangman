import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../server/app.js';
import { RoomManager } from '../server/rooms.js';

let rooms, app;

beforeEach(() => {
  rooms = new RoomManager({ pickWord: () => 'cactus' });
  app = createApp({ rooms, baseUrl: 'http://demo.local:3000' });
});

async function createRoom(overrides = {}) {
  const res = await request(app)
    .post('/api/rooms')
    .send({ visibility: 'public', language: 'en', playerName: 'Host', ...overrides });
  return res;
}

describe('POST /api/rooms', () => {
  it('creates a room and returns the snapshot, player id, and shareable link', async () => {
    const res = await createRoom();
    expect(res.status).toBe(201);
    expect(res.body.room.visibility).toBe('public');
    expect(res.body.room.language).toBe('en');
    expect(res.body.room.status).toBe('waiting');
    expect(res.body.playerId).toBe(res.body.room.players[0].id);
    expect(res.body.roomUrl).toBe(`http://demo.local:3000/room/${res.body.room.id}`);
  });

  it('rejects invalid visibility with a structured error', async () => {
    const res = await createRoom({ visibility: 'secret' });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('INVALID_VISIBILITY');
  });

  it('rejects invalid language with a structured error', async () => {
    const res = await createRoom({ language: 'fr' });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('INVALID_LANGUAGE');
  });

  it('handles a missing request body', async () => {
    const res = await request(app).post('/api/rooms').send();
    expect(res.status).toBe(400);
  });
});

describe('GET /api/rooms', () => {
  it('lists public waiting rooms for the lobby', async () => {
    const created = await createRoom({ language: 'nl' });
    const res = await request(app).get('/api/rooms');
    expect(res.status).toBe(200);
    expect(res.body.rooms).toEqual([
      { id: created.body.room.id, language: 'nl', hostName: 'Host', playerCount: 1 },
    ]);
  });
});

describe('GET /api/rooms/:roomId', () => {
  it('returns the snapshot for an existing room', async () => {
    const created = await createRoom();
    const res = await request(app).get(`/api/rooms/${created.body.room.id}`);
    expect(res.status).toBe(200);
    expect(res.body.room.id).toBe(created.body.room.id);
  });

  it('returns 404 for an unknown room', async () => {
    const res = await request(app).get('/api/rooms/ghost');
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('ROOM_NOT_FOUND');
  });
});

describe('POST /api/rooms/:roomId/join', () => {
  it('joins a guest into a waiting room', async () => {
    const created = await createRoom();
    const res = await request(app)
      .post(`/api/rooms/${created.body.room.id}/join`)
      .send({ playerName: 'Guest' });
    expect(res.status).toBe(200);
    expect(res.body.room.status).toBe('playing');
    expect(res.body.room.players).toHaveLength(2);
    expect(res.body.playerId).toBeDefined();
  });

  it('returns 404 when the room does not exist', async () => {
    const res = await request(app).post('/api/rooms/ghost/join').send({ playerName: 'B' });
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('ROOM_NOT_FOUND');
  });

  it('returns 409 when the room is already full', async () => {
    const created = await createRoom();
    await request(app).post(`/api/rooms/${created.body.room.id}/join`).send({ playerName: 'B' });
    const res = await request(app)
      .post(`/api/rooms/${created.body.room.id}/join`)
      .send({ playerName: 'C' });
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('ROOM_FULL');
  });
});

describe('POST /api/rooms/random/join', () => {
  it('joins an available public waiting room', async () => {
    const created = await createRoom();
    const res = await request(app).post('/api/rooms/random/join').send({ playerName: 'B' });
    expect(res.status).toBe(200);
    expect(res.body.room.id).toBe(created.body.room.id);
  });

  it('reports when no public rooms are available', async () => {
    const res = await request(app).post('/api/rooms/random/join').send({ playerName: 'B' });
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('NO_PUBLIC_ROOMS');
  });
});

describe('unexpected failures', () => {
  it('bubbles non-domain errors up as a server error', async () => {
    rooms.createRoom = () => {
      throw new Error('boom');
    };
    const res = await request(app)
      .post('/api/rooms')
      .send({ visibility: 'public', language: 'en', playerName: 'A' });
    expect(res.status).toBe(500);
  });
});

describe('joining without a request body', () => {
  it('seats the guest with the fallback name on a direct join', async () => {
    const created = await createRoom();
    const res = await request(app).post(`/api/rooms/${created.body.room.id}/join`).send();
    expect(res.status).toBe(200);
    expect(res.body.room.players[1].name).toBe('Stranger');
  });

  it('seats the guest with the fallback name on a random join', async () => {
    await createRoom();
    const res = await request(app).post('/api/rooms/random/join').send();
    expect(res.status).toBe(200);
    expect(res.body.room.players[1].name).toBe('Stranger');
  });
});
