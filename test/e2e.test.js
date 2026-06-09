import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import WebSocket from 'ws';
import { createServer } from '../server/server.js';
import { RoomManager } from '../server/rooms.js';
import { createWordPicker } from '../server/words.js';
import { getWordList } from '../server/words.js';
import { loadConfig } from '../server/config.js';

// Drives the deployed surface (HTTP + WebSocket) exactly like the browser
// client does, with the real curated word lists.

let server, port, rooms;
const sockets = [];

beforeAll(async () => {
  rooms = new RoomManager({ pickWord: createWordPicker() });
  server = createServer(loadConfig({ BASE_URL: 'http://e2e.local' }), { rooms });
  await new Promise((resolve) => server.listen(0, resolve));
  ({ port } = server.address());
});

afterAll(async () => {
  for (const socket of sockets) socket.ws.close();
  await new Promise((resolve) => server.close(resolve));
});

async function api(path, body) {
  const res = await fetch(`http://localhost:${port}${path}`, {
    method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, body: await res.json() };
}

function connect(roomId, playerId) {
  const ws = new WebSocket(`ws://localhost:${port}/ws?roomId=${roomId}&playerId=${playerId}`);
  const queue = [];
  const waiters = [];
  ws.on('message', (data) => {
    const message = JSON.parse(data.toString());
    const waiter = waiters.shift();
    if (waiter) waiter(message);
    else queue.push(message);
  });
  const client = {
    ws,
    next: () =>
      queue.length > 0
        ? Promise.resolve(queue.shift())
        : new Promise((resolve, reject) => {
            setTimeout(() => reject(new Error('timed out')), 3000);
            waiters.push(resolve);
          }),
    send: (message) => ws.send(JSON.stringify(message)),
  };
  sockets.push(client);
  return client;
}

// Plays the current round to its end by always guessing a winning letter
// (the test holds the room manager, so it may peek at the hidden word).
async function playToWin(roomId, clientsByPlayer) {
  let room = rooms.getRoom(roomId);
  const word = room.round.word;
  while (room.round.outcome === null) {
    const letter = [...word].find((l) => !room.round.guessedLetters.includes(l));
    clientsByPlayer[room.activePlayerId].send({ type: 'guess', letter });
    const states = await Promise.all(
      Object.values(clientsByPlayer).map((client) => client.next())
    );
    for (const state of states) {
      expect(state.type).toBe('state');
    }
    room = rooms.getRoom(roomId);
  }
  return room;
}

describe('end-to-end flows', () => {
  it('public room: created, discovered in the lobby, joined, and played to a shared win', async () => {
    const created = await api('/api/rooms', {
      visibility: 'public',
      language: 'en',
      playerName: 'Lucky',
    });
    expect(created.status).toBe(201);
    expect(created.body.roomUrl).toBe(`http://e2e.local/room/${created.body.room.id}`);

    const lobby = await api('/api/rooms');
    expect(lobby.body.rooms.map((r) => r.id)).toContain(created.body.room.id);

    const joined = await api(`/api/rooms/${created.body.room.id}/join`, { playerName: 'Joe' });
    expect(joined.body.room.status).toBe('playing');

    const roomId = created.body.room.id;
    const word = rooms.getRoom(roomId).round.word;
    expect(getWordList('en')).toContain(word);

    const host = connect(roomId, created.body.playerId);
    await host.next();
    const guest = connect(roomId, joined.body.playerId);
    await guest.next();
    await host.next(); // guest presence

    const finished = await playToWin(roomId, {
      [created.body.playerId]: host,
      [joined.body.playerId]: guest,
    });
    expect(finished.status).toBe('finished');
    expect(finished.round.outcome).toBe('won');

    // Rematch keeps the table and the language.
    host.send({ type: 'rematch' });
    const rematch = await host.next();
    await guest.next();
    expect(rematch.room.status).toBe('playing');
    expect(rematch.room.language).toBe('en');
    expect(rematch.room.round.guessedLetters).toEqual([]);
    expect(getWordList('en')).toContain(rooms.getRoom(roomId).round.word);
  });

  it('private room: hidden from the lobby and random join, joinable through its link', async () => {
    const created = await api('/api/rooms', {
      visibility: 'private',
      language: 'nl',
      playerName: 'Ma',
    });

    const lobby = await api('/api/rooms');
    expect(lobby.body.rooms.map((r) => r.id)).not.toContain(created.body.room.id);

    const random = await api('/api/rooms/random/join', { playerName: 'Drifter' });
    expect(random.body.room?.id).not.toBe(created.body.room.id);

    const joined = await api(`/api/rooms/${created.body.room.id}/join`, { playerName: 'Pa' });
    expect(joined.status).toBe(200);
    expect(joined.body.room.status).toBe('playing');

    // Bilingual play: the Dutch table draws from the curated Dutch list.
    expect(getWordList('nl')).toContain(rooms.getRoom(created.body.room.id).round.word);
  });

  it('random join: lands in an eligible public waiting room or reports none available', async () => {
    const created = await api('/api/rooms', {
      visibility: 'public',
      language: 'nl',
      playerName: 'Averell',
    });
    const random = await api('/api/rooms/random/join', { playerName: 'William' });
    expect(random.status).toBe(200);
    expect(random.body.room.id).toBe(created.body.room.id);
    expect(random.body.room.language).toBe('nl');

    const empty = await api('/api/rooms/random/join', { playerName: 'Jack' });
    expect(empty.status).toBe(409);
    expect(empty.body.code).toBe('NO_PUBLIC_ROOMS');
  });
});
