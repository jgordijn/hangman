import type { ClientMessage, ServerMessage } from '../shared/protocol.js';

export interface Connection {
  send(message: ClientMessage): void;
  close(): void;
}

/** Builds the WebSocket URL for the current deployment (local or hosted). */
export function websocketUrl(location: Location): string {
  const scheme = location.protocol === 'https:' ? 'wss' : 'ws';
  return `${scheme}://${location.host}/ws`;
}

/**
 * Opens a WebSocket to the game server. Outbound messages are queued until the
 * socket is open so the UI can act immediately on load (e.g. auto-joining from
 * a shared room link).
 */
export function createConnection(
  url: string,
  onMessage: (message: ServerMessage) => void,
): Connection {
  const socket = new WebSocket(url);
  const queue: ClientMessage[] = [];

  socket.addEventListener('open', () => {
    for (const message of queue.splice(0)) {
      socket.send(JSON.stringify(message));
    }
  });

  socket.addEventListener('message', (event) => {
    onMessage(JSON.parse(event.data as string) as ServerMessage);
  });

  return {
    send(message) {
      if (socket.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify(message));
      } else {
        queue.push(message);
      }
    },
    close() {
      socket.close();
    },
  };
}
