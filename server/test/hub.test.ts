import { beforeEach, describe, expect, it } from 'vitest';
import type { RoomView, ServerMessage } from '@hangman/shared';
import { type Client, GameHub } from '../src/hub.js';

class FakeClient implements Client {
  readonly messages: ServerMessage[] = [];
  send(message: ServerMessage): void {
    this.messages.push(message);
  }
  lastRoom(): RoomView | undefined {
    for (let i = this.messages.length - 1; i >= 0; i--) {
      const m = this.messages[i];
      if (m.type === 'roomState') return m.room;
    }
    return undefined;
  }
  lastLobby() {
    for (let i = this.messages.length - 1; i >= 0; i--) {
      const m = this.messages[i];
      if (m.type === 'lobby') return m.rooms;
    }
    return undefined;
  }
  lastError() {
    for (let i = this.messages.length - 1; i >= 0; i--) {
      const m = this.messages[i];
      if (m.type === 'error') return m;
    }
    return undefined;
  }
}

let idCounter = 0;
let nameCounter = 0;

function buildHub() {
  idCounter = 0;
  nameCounter = 0;
  return new GameHub({
    createId: () => `R${++idCounter}`,
    createName: () => `Player${++nameCounter}`,
    // Always select the first candidate / first word for determinism.
    random: () => 0,
  });
}

const BASE = 'http://test';

let hub: GameHub;

beforeEach(() => {
  hub = buildHub();
});

function connect(): FakeClient {
  const client = new FakeClient();
  hub.connect(client, BASE);
  return client;
}

describe('public lobby discovery', () => {
  it('lists a public waiting room and drops it once the game starts', () => {
    const observer = connect();
    hub.handle(observer, { type: 'subscribeLobby' });

    const host = connect();
    hub.handle(host, { type: 'createRoom', visibility: 'public', language: 'en' });

    expect(observer.lastLobby()).toEqual([
      { id: 'R1', language: 'en', playerCount: 1, maxPlayers: 2, url: `${BASE}/room/R1` },
    ]);

    const guest = connect();
    hub.handle(guest, { type: 'joinRoom', roomId: 'R1' });

    expect(observer.lastLobby()).toEqual([]);
  });
});

describe('private rooms', () => {
  it('hides private rooms from the lobby', () => {
    const observer = connect();
    hub.handle(observer, { type: 'subscribeLobby' });

    const host = connect();
    hub.handle(host, { type: 'createRoom', visibility: 'private', language: 'nl' });

    expect(observer.lastLobby()).toEqual([]);
  });

  it('excludes private rooms from random join', () => {
    const host = connect();
    hub.handle(host, { type: 'createRoom', visibility: 'private', language: 'nl' });

    const seeker = connect();
    hub.handle(seeker, { type: 'joinRandom' });

    expect(seeker.lastError()?.code).toBe('no_public_rooms');
  });
});

describe('room creation', () => {
  it('configures visibility and language from the create request', () => {
    const host = connect();
    hub.handle(host, { type: 'createRoom', visibility: 'private', language: 'nl' });
    const room = host.lastRoom();
    expect(room?.visibility).toBe('private');
    expect(room?.language).toBe('nl');
    expect(room?.status).toBe('waiting');
    expect(room?.url).toBe(`${BASE}/room/R1`);
  });
});

describe('direct-link join', () => {
  it('lets a guest join a waiting room by id', () => {
    const host = connect();
    hub.handle(host, { type: 'createRoom', visibility: 'private', language: 'en' });

    const guest = connect();
    hub.handle(guest, { type: 'joinRoom', roomId: 'R1' });

    expect(guest.lastRoom()?.players).toHaveLength(2);
    expect(guest.lastRoom()?.status).toBe('playing');
  });

  it('rejects a join when the room is full', () => {
    const host = connect();
    hub.handle(host, { type: 'createRoom', visibility: 'public', language: 'en' });
    const guest = connect();
    hub.handle(guest, { type: 'joinRoom', roomId: 'R1' });

    const latecomer = connect();
    hub.handle(latecomer, { type: 'joinRoom', roomId: 'R1' });
    expect(latecomer.lastError()?.code).toBe('room_full');
  });

  it('reports a missing room', () => {
    const guest = connect();
    hub.handle(guest, { type: 'joinRoom', roomId: 'ZZZZ' });
    expect(guest.lastError()?.code).toBe('room_not_found');
  });
});

describe('random join', () => {
  it('assigns a player to a public waiting room', () => {
    const host = connect();
    hub.handle(host, { type: 'createRoom', visibility: 'public', language: 'en' });

    const seeker = connect();
    hub.handle(seeker, { type: 'joinRandom' });
    expect(seeker.lastRoom()?.id).toBe('R1');
  });

  it('reports when no public rooms are available', () => {
    const seeker = connect();
    hub.handle(seeker, { type: 'joinRandom' });
    expect(seeker.lastError()?.code).toBe('no_public_rooms');
  });
});

describe('synchronized gameplay', () => {
  function startGame() {
    const host = connect();
    hub.handle(host, { type: 'createRoom', visibility: 'public', language: 'en' });
    const guest = connect();
    hub.handle(guest, { type: 'joinRoom', roomId: 'R1' });
    return { host, guest };
  }

  it('shows both players the same masked word and turn', () => {
    const { host, guest } = startGame();
    // Word is 'ANCHOR' (first English word, random() -> index 0).
    const active = host.lastRoom()!.game!.activePlayerId;
    const activeClient = host.lastRoom()!.you === active ? host : guest;

    hub.handle(activeClient, { type: 'guess', letter: 'A' });

    const hostGame = host.lastRoom()!.game!;
    const guestGame = guest.lastRoom()!.game!;
    expect(hostGame.masked).toEqual(guestGame.masked);
    expect(hostGame.masked[0]).toBe('A');
    expect(hostGame.activePlayerId).not.toBe(active);
  });

  it('rejects an out-of-turn guess and keeps the turn', () => {
    const { host, guest } = startGame();
    const active = host.lastRoom()!.game!.activePlayerId;
    const idle = host.lastRoom()!.you === active ? guest : host;

    hub.handle(idle, { type: 'guess', letter: 'A' });
    expect(idle.lastError()?.code).toBe('not_your_turn');
    expect(host.lastRoom()!.game!.activePlayerId).toBe(active);
  });
});

describe('rematch', () => {
  it('starts a new round preserving the room language', () => {
    const host = connect();
    hub.handle(host, { type: 'createRoom', visibility: 'public', language: 'nl' });
    const guest = connect();
    hub.handle(guest, { type: 'joinRoom', roomId: 'R1' });

    // Force a loss by playing six wrong letters in turn.
    const wrong = ['Q', 'W', 'X', 'Z', 'F', 'V', 'P', 'M', 'L', 'K'];
    let i = 0;
    while (host.lastRoom()!.game!.status === 'playing') {
      const active = host.lastRoom()!.game!.activePlayerId;
      const client = host.lastRoom()!.you === active ? host : guest;
      hub.handle(client, { type: 'guess', letter: wrong[i++] });
    }
    expect(host.lastRoom()!.status).toBe('finished');

    hub.handle(host, { type: 'rematch' });
    const room = host.lastRoom()!;
    expect(room.status).toBe('playing');
    expect(room.language).toBe('nl');
    expect(room.game!.outcome).toBeNull();
  });
});

describe('leaving a table', () => {
  it('returns the leaver to the saloon and reopens the table', () => {
    const host = connect();
    hub.handle(host, { type: 'createRoom', visibility: 'public', language: 'en' });
    const guest = connect();
    hub.handle(guest, { type: 'joinRoom', roomId: 'R1' });

    hub.handle(guest, { type: 'leave' });

    expect(guest.messages.some((m) => m.type === 'leftRoom')).toBe(true);
    expect(guest.lastLobby()).toBeDefined();
    // The remaining host is back to waiting for a new partner.
    expect(host.lastRoom()!.status).toBe('waiting');
    expect(host.lastRoom()!.players).toHaveLength(1);
  });

  it('removes the room when the last player leaves', () => {
    const observer = connect();
    hub.handle(observer, { type: 'subscribeLobby' });
    const host = connect();
    hub.handle(host, { type: 'createRoom', visibility: 'public', language: 'en' });
    expect(observer.lastLobby()).toHaveLength(1);

    hub.handle(host, { type: 'leave' });
    expect(observer.lastLobby()).toHaveLength(0);
  });
});
