import type { Server } from 'node:http';
import { WebSocketServer, type WebSocket } from 'ws';
import type { ServerMessage } from '@hangman/shared';
import { type ServerConfig, resolveBaseUrl } from './config.js';
import { type Client, GameHub } from './hub.js';
import { parseClientMessage } from './protocol.js';

function wrapSocket(socket: WebSocket): Client {
  return {
    send(message: ServerMessage): void {
      if (socket.readyState === socket.OPEN) {
        socket.send(JSON.stringify(message));
      }
    },
  };
}

/** Attach the WebSocket game protocol to an existing HTTP server. */
export function attachRealtime(httpServer: Server, hub: GameHub, config: ServerConfig): WebSocketServer {
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

  wss.on('connection', (socket: WebSocket, request) => {
    const client = wrapSocket(socket);
    const baseUrl = resolveBaseUrl(
      config,
      request.headers['x-forwarded-proto'] as string | undefined,
      request.headers.host,
    );
    hub.connect(client, baseUrl);

    socket.on('message', (data) => {
      const message = parseClientMessage(data.toString());
      if (!message) {
        client.send({ type: 'error', code: 'bad_request', message: 'Malformed request.' });
        return;
      }
      hub.handle(client, message);
    });

    socket.on('close', () => hub.disconnect(client));
    socket.on('error', () => hub.disconnect(client));
  });

  return wss;
}
