import { afterEach, describe, expect, it } from "vitest";
import WebSocket from "ws";
import { createServerRuntime, startServer } from "./server";

const sockets: WebSocket[] = [];

afterEach(() => {
  closeSockets();
});

function closeSockets(): void {
  for (const socket of sockets.splice(0)) {
    socket.close();
  }
}

function closeSocket(socket: WebSocket): Promise<void> {
  return new Promise((resolve) => {
    socket.once("close", () => resolve());
    socket.close();
  });
}

describe("server runtime", () => {
  it("exposes lobby, room creation, joining, guessing, rematch, leave, and realtime updates", async () => {
    const runtime = createServerRuntime({ baseUrl: "http://play.test", now: () => 1, random: () => 0 });
    const server = runtime.server.listen(0);
    try {
      const port = await listeningPort(server);
      const origin = `http://127.0.0.1:${port}`;
      const host = await post(origin, "/api/rooms", { visibility: "public", language: "en", playerName: "Ada" });
      expect(host.room.shareUrl).toBe("http://play.test/room/room-1");
      expect(await get(origin, "/api/config")).toEqual({ baseUrl: "http://play.test" });
      expect((await get(origin, "/api/rooms/room-1")).room.id).toBe("room-1");
      expect(await get(origin, "/api/rooms/missing", 404)).toEqual({ error: "Room not found" });
      expect((await fetch(`${origin}/room/room-1`)).status).toBe(200);
      expect(await get(origin, "/api/lobby")).toMatchObject({
        rooms: [{ id: "room-1", language: "en", players: 1 }]
      });

      const updates = collectMessages(await connectWs(origin, host.room.id));
      await expectClosed(connectWs(origin, ""));
      const guest = await post(origin, "/api/rooms/room-1/join", { playerName: "Jeroen" });
      expect(guest.room.status).toBe("playing");
      expect(await updates.nextType("room")).toMatchObject({ room: { status: "playing" } });

      const guess = await post(origin, "/api/rooms/room-1/guess", { playerId: guest.player.id, guess: "p" });
      expect(guess.event).toBe("correct");
      expect(await updates.nextType("room")).toMatchObject({ room: { round: { revealed: ["p", "_", "_", "_", "_", "_", "_"] } } });

      expect((await post(origin, "/api/rooms/room-1/rematch", {})).room.language).toBe("en");
      expect(await post(origin, "/api/rooms/missing/rematch", {}, 400)).toEqual({ error: "Room not found" });
      expect(await post(origin, "/api/rooms/missing/guess", { playerId: "x", guess: "a" }, 404)).toEqual({ error: "Room not found" });
      expect((await post(origin, "/api/rooms/room-1/leave", { playerId: guest.player.id })).room.players).toHaveLength(1);
      expect((await post(origin, "/api/rooms/room-1/leave", { playerId: host.player.id })).room).toBeNull();
      expect(await post(origin, "/api/rooms/room-1/leave", { playerId: host.player.id }, 404)).toEqual({ error: "Room not found" });
    } finally {
      closeSockets();
      await closeServer(server);
    }
  });

  it("reports unavailable joins and random joins", async () => {
    const runtime = createServerRuntime({ baseUrl: "http://play.test", now: () => 1, random: () => 0 });
    const server = runtime.server.listen(0);
    try {
      const origin = `http://127.0.0.1:${await listeningPort(server)}`;
      expect(await post(origin, "/api/rooms/random", { playerName: "Ada" }, 404)).toEqual({ error: "No public rooms are currently available" });
      await post(origin, "/api/rooms", { visibility: "private", language: "nl", playerName: "Ada" });
      const publicRoom = await post(origin, "/api/rooms", { visibility: "public", language: "nl", playerName: "Random Host" });
      expect((await post(origin, "/api/rooms/random", { playerName: "Random Guest" })).room.id).toBe(publicRoom.room.id);
      expect(await post(origin, "/api/rooms/room-404/join", { playerName: "Jeroen" }, 404)).toEqual({ error: "Room is unavailable for joining" });
    } finally {
      closeSockets();
      await closeServer(server);
    }
  });

  it("handles routes with omitted request bodies using safe defaults", async () => {
    const runtime = createServerRuntime({ baseUrl: "http://play.test", now: () => 1, random: () => 0 });
    const server = runtime.server.listen(0);
    try {
      const origin = `http://127.0.0.1:${await listeningPort(server)}`;
      const host = await postWithoutBody(origin, "/api/rooms");
      expect(host.room.visibility).toBe("public");
      expect(host.room.language).toBe("en");
      expect(host.player.name).toBe("Stranger");
      const firstSocket = await connectWs(origin, host.room.id);
      const secondSocket = await connectWs(origin, host.room.id);
      await closeSocket(firstSocket);
      expect((await postWithoutBody(origin, "/api/rooms/random")).room.id).toBe(host.room.id);
      await closeSocket(secondSocket);
      const directHost = await postWithoutBody(origin, "/api/rooms");
      expect((await postWithoutBody(origin, `/api/rooms/${directHost.room.id}/join`)).player.name).toBe("Stranger");
      expect((await postWithoutBody(origin, "/api/rooms/room-1/guess")).event).toBe("out-of-turn");
      expect((await postWithoutBody(origin, "/api/rooms/room-1/leave")).room.players).toHaveLength(2);
    } finally {
      await closeServer(server);
    }
  });

  it("starts with supplied runtime configuration", async () => {
    const server = startServer({ host: "127.0.0.1", port: 0, baseUrl: "http://configured.test" });
    try {
      const origin = `http://127.0.0.1:${await listeningPort(server)}`;
      expect(await get(origin, "/api/config")).toEqual({ baseUrl: "http://configured.test" });
    } finally {
      await closeServer(server);
    }
  });
});

function connectWs(origin: string, roomId: string): Promise<WebSocket> {
  const suffix = roomId ? `/ws?roomId=${roomId}` : "/ws";
  const socket = new WebSocket(`${origin.replace("http", "ws")}${suffix}`);
  sockets.push(socket);
  return new Promise((resolve, reject) => {
    socket.once("open", () => resolve(socket));
    socket.once("error", reject);
  });
}

async function expectClosed(socketPromise: Promise<WebSocket>): Promise<void> {
  const socket = await socketPromise;
  await new Promise<void>((resolve) => socket.once("close", () => resolve()));
}

function collectMessages(socket: WebSocket): { nextType: (type: string) => Promise<unknown> } {
  const messages: unknown[] = [];
  const waiters: Array<() => void> = [];
  socket.on("message", (data) => {
    messages.push(JSON.parse(String(data)));
    waiters.splice(0).forEach((resolve) => resolve());
  });
  return {
    async nextType(type: string): Promise<unknown> {
      for (;;) {
        const index = messages.findIndex((message) => Boolean(message && typeof message === "object" && "type" in message && message.type === type));
        if (index >= 0) {
          return messages.splice(index, 1)[0];
        }
        await new Promise<void>((resolve) => waiters.push(resolve));
      }
    }
  };
}

async function get(origin: string, path: string, expectedStatus = 200): Promise<any> {
  const response = await fetch(`${origin}${path}`);
  expect(response.status).toBe(expectedStatus);
  return readJson(response);
}

async function post(origin: string, path: string, body: unknown, expectedStatus = 200): Promise<any> {
  const response = await fetch(`${origin}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body)
  });
  expect(response.status).toBe(expectedStatus);
  return readJson(response);
}

async function postWithoutBody(origin: string, path: string, expectedStatus = 200): Promise<any> {
  const response = await fetch(`${origin}${path}`, { method: "POST" });
  expect(response.status).toBe(expectedStatus);
  return readJson(response);
}

async function readJson(response: Response): Promise<any> {
  return response.json();
}

async function listeningPort(server: { address: () => string | { port: number } | null }): Promise<number> {
  const address = server.address();
  if (address && typeof address !== "string") {
    return address.port;
  }
  await new Promise((resolve) => setTimeout(resolve, 0));
  return listeningPort(server);
}

function closeServer(server: { close: (callback: (error?: Error) => void) => void }): Promise<void> {
  return new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
}
