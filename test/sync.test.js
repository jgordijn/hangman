import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import WebSocket from 'ws';
import { createServer } from '../server/server.js';
import { RoomManager } from '../server/rooms.js';
import { loadConfig } from '../server/config.js';

let server, port, rooms, clients;

function startServer(options = {}) {
  rooms = new RoomManager({ pickWord: () => 'cactus' });
  server = createServer(loadConfig({}), { rooms, gracePeriodMs: 40, ...options });
  return new Promise((resolve) => {
    server.listen(0, () => {
      ({ port } = server.address());
      resolve();
    });
  });
}

class TestClient {
  constructor(roomId, playerId) {
    this.messages = [];
    this.waiters = [];
    this.closed = new Promise((resolve) => {
      this.resolveClosed = resolve;
    });
    this.ws = new WebSocket(`ws://localhost:${port}/ws?roomId=${roomId}&playerId=${playerId}`);
    this.ws.on('message', (data) => {
      const message = JSON.parse(data.toString());
      const waiter = this.waiters.shift();
      if (waiter) waiter(message);
      else this.messages.push(message);
    });
    this.ws.on('close', () => this.resolveClosed());
    clients.push(this);
  }

  next() {
    if (this.messages.length > 0) {
      return Promise.resolve(this.messages.shift());
    }
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('timed out waiting for message')), 2000);
      this.waiters.push((message) => {
        clearTimeout(timer);
        resolve(message);
      });
    });
  }

  send(message) {
    this.ws.send(JSON.stringify(message));
  }

  sendRaw(data) {
    this.ws.send(data);
  }

  close() {
    this.ws.close();
  }
}

function seatTwoPlayers() {
  const { room, player: host } = rooms.createRoom({
    visibility: 'public',
    language: 'en',
    playerName: 'Host',
  });
  const { player: guest } = rooms.joinRoom(room.id, { playerName: 'Guest' });
  return { room, host, guest };
}

beforeEach(async () => {
  clients = [];
  await startServer();
});

afterEach(async () => {
  for (const client of clients) client.close();
  await new Promise((resolve) => server.close(resolve));
});

describe('websocket room sync', () => {
  it('sends the current room state when a player connects', async () => {
    const { room, host } = seatTwoPlayers();
    const client = new TestClient(room.id, host.id);
    const message = await client.next();
    expect(message.type).toBe('state');
    expect(message.room.id).toBe(room.id);
    expect(message.room.status).toBe('playing');
    expect(message.room.players.find((p) => p.id === host.id).connected).toBe(true);
  });

  it('broadcasts presence so the host sees the guest arrive', async () => {
    const { room, host, guest } = seatTwoPlayers();
    const hostClient = new TestClient(room.id, host.id);
    await hostClient.next();
    new TestClient(room.id, guest.id);
    const update = await hostClient.next();
    expect(update.room.players.find((p) => p.id === guest.id).connected).toBe(true);
  });

  it('broadcasts guesses to both players in real time', async () => {
    const { room, host, guest } = seatTwoPlayers();
    const hostClient = new TestClient(room.id, host.id);
    await hostClient.next();
    const guestClient = new TestClient(room.id, guest.id);
    await guestClient.next();
    await hostClient.next();

    hostClient.send({ type: 'guess', letter: 'c' });
    const [hostView, guestView] = [await hostClient.next(), await guestClient.next()];
    for (const view of [hostView, guestView]) {
      expect(view.type).toBe('state');
      expect(view.room.round.maskedWord).toEqual(['c', null, 'c', null, null, null]);
      expect(view.room.activePlayerId).toBe(guest.id);
    }
  });

  it('sends a rejection only to the offending player', async () => {
    const { room, host, guest } = seatTwoPlayers();
    const hostClient = new TestClient(room.id, host.id);
    await hostClient.next();
    const guestClient = new TestClient(room.id, guest.id);
    await guestClient.next();
    await hostClient.next();

    guestClient.send({ type: 'guess', letter: 'c' });
    const rejection = await guestClient.next();
    expect(rejection).toMatchObject({ type: 'error', code: 'NOT_YOUR_TURN' });
    expect(hostClient.messages).toHaveLength(0);
  });

  it('broadcasts a fresh round after a rematch request', async () => {
    const { room, host, guest } = seatTwoPlayers();
    let current = host.id;
    for (const letter of ['z', 'q', 'w', 'x', 'y', 'p']) {
      rooms.guess(room.id, current, letter);
      current = current === host.id ? guest.id : host.id;
    }
    const client = new TestClient(room.id, host.id);
    await client.next();

    client.send({ type: 'rematch' });
    const update = await client.next();
    expect(update.room.status).toBe('playing');
    expect(update.room.round.outcome).toBeNull();
    expect(update.room.round.guessedLetters).toEqual([]);
  });

  it('removes a player who sends leave and informs the other player', async () => {
    const { room, host, guest } = seatTwoPlayers();
    const hostClient = new TestClient(room.id, host.id);
    await hostClient.next();
    const guestClient = new TestClient(room.id, guest.id);
    await guestClient.next();
    await hostClient.next();

    guestClient.send({ type: 'leave' });
    const update = await hostClient.next();
    expect(update.room.players).toHaveLength(1);
    expect(update.room.status).toBe('waiting');
    await guestClient.closed;
  });

  it('rejects a connection for an unknown room', async () => {
    const client = new TestClient('ghost', 'nobody');
    const message = await client.next();
    expect(message).toMatchObject({ type: 'error', code: 'ROOM_NOT_FOUND' });
    await client.closed;
  });

  it('rejects a connection for a player who is not seated in the room', async () => {
    const { room } = seatTwoPlayers();
    const client = new TestClient(room.id, 'outsider');
    const message = await client.next();
    expect(message).toMatchObject({ type: 'error', code: 'NOT_IN_ROOM' });
    await client.closed;
  });

  it('answers malformed JSON with an error message', async () => {
    const { room, host } = seatTwoPlayers();
    const client = new TestClient(room.id, host.id);
    await client.next();
    client.sendRaw('not json');
    const message = await client.next();
    expect(message).toMatchObject({ type: 'error', code: 'BAD_MESSAGE' });
  });

  it('answers unknown message types with an error message', async () => {
    const { room, host } = seatTwoPlayers();
    const client = new TestClient(room.id, host.id);
    await client.next();
    client.send({ type: 'yodel' });
    const message = await client.next();
    expect(message).toMatchObject({ type: 'error', code: 'BAD_MESSAGE' });
  });

  it('frees the seat when a disconnected player does not return in time', async () => {
    const { room, host, guest } = seatTwoPlayers();
    const hostClient = new TestClient(room.id, host.id);
    await hostClient.next();
    const guestClient = new TestClient(room.id, guest.id);
    await guestClient.next();
    await hostClient.next();

    guestClient.close();
    // First the presence update, then the seat is freed after the grace period.
    const presence = await hostClient.next();
    expect(presence.room.players.find((p) => p.id === guest.id).connected).toBe(false);
    const update = await hostClient.next();
    expect(update.room.players).toHaveLength(1);
  });

  it('keeps the seat when the player reconnects within the grace period', async () => {
    // A slow CI run must not eat the grace period before the reconnect lands.
    await new Promise((resolve) => server.close(resolve));
    await startServer({ gracePeriodMs: 5000 });
    const { room, host, guest } = seatTwoPlayers();
    const guestClient = new TestClient(room.id, guest.id);
    await guestClient.next();
    guestClient.close();
    await guestClient.closed;

    const reconnected = new TestClient(room.id, guest.id);
    await reconnected.next();
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(rooms.getRoom(room.id).players).toHaveLength(2);
    expect(rooms.getRoom(room.id).players.find((p) => p.id === host.id)).toBeDefined();
  });
});

describe('unexpected failures', () => {
  it('reports non-domain errors as INTERNAL without crashing the room', async () => {
    const { room, host } = seatTwoPlayers();
    const client = new TestClient(room.id, host.id);
    await client.next();
    rooms.guess = () => {
      throw new Error('boom');
    };
    client.send({ type: 'guess', letter: 'c' });
    const message = await client.next();
    expect(message).toMatchObject({ type: 'error', code: 'INTERNAL', message: 'boom' });
  });
});
