export function extractRoomId(input) {
  const text = (input ?? '').trim();
  const fromLink = text.match(/\/room\/([a-z0-9]+)/);
  if (fromLink) {
    return fromLink[1];
  }
  return /^[a-z0-9]{4,}$/.test(text) ? text : null;
}
