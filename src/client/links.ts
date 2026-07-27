/**
 * Extract a room id from a pasted value, which may be a full shareable URL
 * (containing `?room=CODE`) or a raw room code.
 */
export function parseRoomId(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }
  const match = trimmed.match(/[?&]room=([^&\s#]+)/);
  if (match) {
    return decodeURIComponent(match[1] as string);
  }
  return trimmed;
}

/** Read the room id from a location search string such as `?room=ABC123`. */
export function roomIdFromSearch(search: string): string | null {
  const match = search.match(/[?&]room=([^&#]+)/);
  return match ? decodeURIComponent(match[1] as string) : null;
}
