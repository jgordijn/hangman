import express from "express";
import { existsSync, readFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { WebSocketServer, type WebSocket } from "ws";
import type { Language, Room, RoomVisibility } from "../shared/models.js";
import { getRuntimeConfig, type RuntimeConfig } from "./config.js";
import { RoomManager } from "./roomManager.js";

interface ServerRuntimeOptions {
  baseUrl: string;
  now?: () => number;
  random?: () => number;
}

export function createServerRuntime(options: ServerRuntimeOptions) {
  const app = express();
  const rooms = new RoomManager(options);
  const server = createServer(app);
  const realtime = new RoomRealtime(server);

  app.use(express.json());
  app.get("/api/config", (_request, response) => {
    response.json({ baseUrl: options.baseUrl });
  });
  app.get("/api/lobby", (_request, response) => {
    response.json({ rooms: rooms.listLobby() });
  });
  app.get("/api/rooms/:roomId", (request, response) => {
    const room = rooms.getRoom(request.params.roomId);
    if (!room) {
      response.status(404).json({ error: "Room not found" });
      return;
    }
    response.json({ room });
  });
  app.post("/api/rooms", (request, response) => {
    const room = rooms.createRoom({
      visibility: parseVisibility(request.body?.visibility),
      language: parseLanguage(request.body?.language),
      playerName: String(request.body?.playerName ?? "")
    });
    response.json({ room, player: room.players[0] });
    realtime.broadcast(room);
  });
  app.post("/api/rooms/random", (request, response) => {
    const result = rooms.joinRandom(String(request.body?.playerName ?? ""));
    if (!result) {
      response.status(404).json({ error: "No public rooms are currently available" });
      return;
    }
    response.json(result);
    realtime.broadcast(result.room);
  });
  app.post("/api/rooms/:roomId/join", (request, response) => {
    try {
      const result = rooms.joinRoom(request.params.roomId, String(request.body?.playerName ?? ""));
      response.json(result);
      realtime.broadcast(result.room);
    } catch (error) {
      response.status(404).json({ error: errorMessage(error as Error) });
    }
  });
  app.post("/api/rooms/:roomId/guess", (request, response) => {
    try {
      const result = rooms.guess(request.params.roomId, String(request.body?.playerId ?? ""), String(request.body?.guess ?? ""));
      response.json(result);
      realtime.broadcast(result.room);
    } catch (error) {
      response.status(404).json({ error: errorMessage(error as Error) });
    }
  });
  app.post("/api/rooms/:roomId/rematch", (request, response) => {
    try {
      const room = rooms.rematch(request.params.roomId);
      response.json({ room });
      realtime.broadcast(room);
    } catch (error) {
      response.status(400).json({ error: errorMessage(error as Error) });
    }
  });
  app.post("/api/rooms/:roomId/leave", (request, response) => {
    try {
      const room = rooms.leaveRoom(request.params.roomId, String(request.body?.playerId ?? ""));
      response.json({ room });
      if (room) {
        realtime.broadcast(room);
      }
    } catch (error) {
      response.status(404).json({ error: errorMessage(error as Error) });
    }
  });

  serveClient(app);

  return { app, server, rooms };
}

export function startServer(config: RuntimeConfig = getRuntimeConfig(process.env)): Server {
  const { server } = createServerRuntime({ baseUrl: config.baseUrl });
  server.listen(config.port, config.host, () => {
    console.log(`Hangman saloon listening on ${config.host}:${config.port}`);
  });
  return server;
}

class RoomRealtime {
  private readonly socketsByRoom = new Map<string, Set<WebSocket>>();

  constructor(server: ReturnType<typeof createServer>) {
    const wss = new WebSocketServer({ server, path: "/ws" });
    wss.on("connection", (socket, request) => {
      /* c8 ignore next */
      const roomId = new URL(request.url as string, "http://localhost").searchParams.get("roomId");
      if (!roomId) {
        socket.close();
        return;
      }
      const sockets = this.socketsByRoom.get(roomId) ?? new Set<WebSocket>();
      sockets.add(socket);
      this.socketsByRoom.set(roomId, sockets);
      socket.on("close", () => {
        sockets.delete(socket);
        /* c8 ignore next */
        if (sockets.size === 0) {
          this.socketsByRoom.delete(roomId);
        }
      });
    });
  }

  broadcast(room: Room): void {
    const message = JSON.stringify({ type: "room", room });
    for (const socket of this.socketsByRoom.get(room.id) ?? []) {
      socket.send(message);
    }
  }
}

function parseVisibility(value: unknown): RoomVisibility {
  return value === "private" ? "private" : "public";
}

function parseLanguage(value: unknown): Language {
  return value === "nl" ? "nl" : "en";
}

function errorMessage(error: Error): string {
  return error.message;
}

function serveClient(app: express.Express): void {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const clientDir = [path.resolve(here, "../../client"), path.resolve(here, "../client"), path.resolve(here, "../..")].find((candidate) => existsSync(path.join(candidate, "index.html"))) as string;
  const indexHtml = path.join(clientDir, "index.html");
  app.use(express.static(clientDir));
  app.get(/^(?!\/api|\/ws).*/, (_request, response) => {
    response.type("html").send(readFileSync(indexHtml, "utf8"));
  });
}
