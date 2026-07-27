import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, extname, join, normalize } from "node:path";
import { randomUUID } from "node:crypto";
import { WebSocketServer, type WebSocket } from "ws";

import { loadConfig } from "./config.js";
import { RoomManager } from "./roomManager.js";
import { GameHub, type ClientConnection } from "./hub.js";
import type { ClientMessage } from "../shared/protocol.js";

const here = dirname(fileURLToPath(import.meta.url));
// Static assets live in <repo>/public; from dist/server that is ../../public.
const publicDir = join(here, "..", "..", "public");

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".map": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

const config = loadConfig(process.env);
const manager = new RoomManager({ baseUrl: config.baseUrl });
const hub = new GameHub(manager);

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", "http://localhost");
  let pathname = decodeURIComponent(url.pathname);
  if (pathname === "/") {
    pathname = "/index.html";
  }
  const filePath = normalize(join(publicDir, pathname));
  if (!filePath.startsWith(publicDir)) {
    res.writeHead(403).end("Forbidden");
    return;
  }
  try {
    const body = await readFile(filePath);
    res.writeHead(200, {
      "content-type": MIME[extname(filePath)] ?? "application/octet-stream",
    });
    res.end(body);
  } catch {
    res.writeHead(404).end("Not found");
  }
});

const wss = new WebSocketServer({ server });
wss.on("connection", (socket: WebSocket) => {
  const id = randomUUID();
  const connection: ClientConnection = {
    id,
    send: (message) => {
      if (socket.readyState === socket.OPEN) {
        socket.send(JSON.stringify(message));
      }
    },
  };
  hub.connect(connection);

  socket.on("message", (data) => {
    try {
      const message = JSON.parse(data.toString()) as ClientMessage;
      hub.handle(id, message);
    } catch {
      connection.send({
        type: "error",
        code: "bad-message",
        message: "Malformed message.",
      });
    }
  });

  socket.on("close", () => hub.disconnect(id));
});

server.listen(config.port, config.host, () => {
  console.log(
    `Saloon Hangman running at ${config.baseUrl} (bound to ${config.host}:${config.port})`,
  );
});
