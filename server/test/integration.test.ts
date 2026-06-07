import { createServer, type Server } from 'node:http';
import { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { WebSocket } from 'ws';
import type { ClientMessage, RoomView, ServerMessage } from '@hangman/shared';
import { loadConfig } from '../src/config.js';
import { GameHub } from '../src/hub.js';
import { attachRealtime } from '../src/realtime.js';

let server: Server;
let port: number;

beforeAll(async () => {
  server = createServer();
  attachRealtime(server, new GameHub(), loadConfig({ BASE_URL: 'http://gulch.test' }));
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  port = (server.address() as AddressInfo).port;
});

afterAll(() => {
  server.close();
});

/** A test client that records server messages and resolves promises on demand. */
class TestPlayer {
  private readonly socket: WebSocket;
  private readonly inbox: ServerMessage[] = [];
  private waiter: ((m: ServerMessage) => void) | null = null;

  constructor() {
    this.socket = new WebSocket(`ws://127.0.0.1:${port}/ws`);
    this.socket.on('message', (data) => {
      const message = JSON.parse(data.toString()) as ServerMessage;
      if (this.waiter) {
        const resolve = this.waiter;
        this.waiter = null;
        resolve(message);
      } else {
        this.inbox.push(message);
      }
    });
  }

  open(): Promise<void> {
    return new Promise((resolve) => this.socket.on('open', () => resolve()));
  }

  send(message: ClientMessage): void {
    this.socket.send(JSON.stringify(message));
  }

  /** Wait for the next server message matching the predicate. */
  next(match: (m: ServerMessage) => boolean): Promise<ServerMessage> {
    const queued = this.inbox.findIndex(match);
    if (queued >= 0) return Promise.resolve(this.inbox.splice(queued, 1)[0]);
    return new Promise((resolve) => {
      this.waiter = (m) => (match(m) ? resolve(m) : this.next(match).then(resolve));
    });
  }

  nextRoom(predicate: (room: RoomView) => boolean = () => true): Promise<RoomView> {
    return this.next((m) => m.type === 'roomState' && predicate(m.room)).then(
      (m) => (m as Extract<ServerMessage, { type: 'roomState' }>).room,
    );
  }

  close(): void {
    this.socket.close();
  }
}

describe('end-to-end multiplayer game', () => {
  it('plays a full bilingual round across two real connections', async () => {
    const host = new TestPlayer();
    const guest = new TestPlayer();
    await Promise.all([host.open(), guest.open()]);

    host.send({ type: 'createRoom', visibility: 'public', language: 'en' });
    const created = await host.nextRoom();
    expect(created.status).toBe('waiting');
    expect(created.url).toBe(`http://gulch.test/room/${created.id}`);

    guest.send({ type: 'joinRoom', roomId: created.id });
    const playing = await guest.nextRoom((r) => r.status === 'playing');
    // Drain the host's matching start broadcast so both inboxes start empty.
    await host.nextRoom((r) => r.status === 'playing');
    expect(playing.players).toHaveLength(2);
    expect(playing.game?.activePlayerId).not.toBeNull();

    // Play to completion, always guessing with whoever holds the turn.
    const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
    let room = playing;
    let li = 0;
    while (room.game && room.game.status === 'playing' && li < letters.length) {
      const active = room.game.activePlayerId;
      const mover = active === host_id(room, host) ? host : guest;
      const other = mover === host ? guest : host;
      mover.send({ type: 'guess', letter: letters[li++] });
      // Both connections observe the same updated state.
      const moverRoom = await mover.nextRoom();
      const otherRoom = await other.nextRoom();
      expect(otherRoom.game?.masked).toEqual(moverRoom.game?.masked);
      expect(otherRoom.game?.wrongCount).toBe(moverRoom.game?.wrongCount);
      room = moverRoom;
    }

    expect(room.status).toBe('finished');
    expect(['won', 'lost']).toContain(room.game?.outcome);
    expect(room.game?.revealedWord).toBeTruthy();

    host.close();
    guest.close();
  });
});

/** Resolve which connection owns the active player id by checking its own view. */
function host_id(room: RoomView, _host: TestPlayer): string {
  // The host created the room, so it is players[0]; activePlayerId comparisons
  // are made against the room's own player ids.
  return room.players[0].id;
}
