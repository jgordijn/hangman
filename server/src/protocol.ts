import type { ClientMessage, Language, Visibility } from '@hangman/shared';

function isLanguage(value: unknown): value is Language {
  return value === 'nl' || value === 'en';
}

function isVisibility(value: unknown): value is Visibility {
  return value === 'public' || value === 'private';
}

/**
 * Parse and validate a raw client frame. Returns null for anything that is not
 * a well-formed client message so the caller can reject it safely.
 */
export function parseClientMessage(raw: string): ClientMessage | null {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof data !== 'object' || data === null) return null;
  const message = data as Record<string, unknown>;

  switch (message.type) {
    case 'subscribeLobby':
    case 'joinRandom':
    case 'rematch':
    case 'leave':
      return { type: message.type };
    case 'createRoom':
      if (!isVisibility(message.visibility) || !isLanguage(message.language)) return null;
      return { type: 'createRoom', visibility: message.visibility, language: message.language };
    case 'joinRoom':
      if (typeof message.roomId !== 'string' || message.roomId.length === 0) return null;
      return { type: 'joinRoom', roomId: message.roomId };
    case 'guess':
      if (typeof message.letter !== 'string') return null;
      return { type: 'guess', letter: message.letter };
    default:
      return null;
  }
}
