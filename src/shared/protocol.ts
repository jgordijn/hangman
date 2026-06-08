import {
  isLanguage,
  isVisibility,
  type Language,
  type LobbyRoomSummary,
  type RoomView,
  type Visibility,
} from './models.js';

/** Messages sent from the browser client to the server. */
export type ClientMessage =
  | { type: 'list-rooms' }
  | { type: 'create-room'; visibility: Visibility; language: Language; name?: string }
  | { type: 'join-room'; roomId: string; name?: string }
  | { type: 'join-random'; name?: string }
  | { type: 'guess'; letter: string }
  | { type: 'rematch' }
  | { type: 'leave-room' };

/** Messages pushed from the server to the browser client. */
export type ServerMessage =
  | { type: 'welcome'; playerId: string }
  | { type: 'lobby'; rooms: LobbyRoomSummary[] }
  | { type: 'room'; room: RoomView; roomUrl: string }
  | { type: 'left' }
  | { type: 'error'; code: string; message: string };

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null
    ? (value as Record<string, unknown>)
    : null;
}

/**
 * Safely parses and validates a raw client message string. Returns a typed
 * {@link ClientMessage} or `null` when the payload is malformed or unknown, so
 * the server can reject it without trusting unsanitised input.
 */
export function parseClientMessage(raw: string): ClientMessage | null {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  const msg = asRecord(data);
  if (!msg || typeof msg.type !== 'string') {
    return null;
  }

  switch (msg.type) {
    case 'list-rooms':
    case 'rematch':
    case 'leave-room':
      return { type: msg.type };
    case 'join-random':
      return { type: 'join-random', name: optionalName(msg.name) };
    case 'create-room':
      if (!isVisibility(msg.visibility) || !isLanguage(msg.language)) {
        return null;
      }
      return {
        type: 'create-room',
        visibility: msg.visibility,
        language: msg.language,
        name: optionalName(msg.name),
      };
    case 'join-room':
      if (typeof msg.roomId !== 'string' || msg.roomId === '') {
        return null;
      }
      return { type: 'join-room', roomId: msg.roomId, name: optionalName(msg.name) };
    case 'guess':
      if (typeof msg.letter !== 'string') {
        return null;
      }
      return { type: 'guess', letter: msg.letter };
    default:
      return null;
  }
}

function optionalName(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : undefined;
}
