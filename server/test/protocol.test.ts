import { describe, expect, it } from 'vitest';
import { parseClientMessage } from '../src/protocol.js';

describe('parseClientMessage', () => {
  it('accepts well-formed messages', () => {
    expect(parseClientMessage('{"type":"subscribeLobby"}')).toEqual({ type: 'subscribeLobby' });
    expect(
      parseClientMessage('{"type":"createRoom","visibility":"public","language":"en"}'),
    ).toEqual({ type: 'createRoom', visibility: 'public', language: 'en' });
    expect(parseClientMessage('{"type":"joinRoom","roomId":"R1"}')).toEqual({
      type: 'joinRoom',
      roomId: 'R1',
    });
    expect(parseClientMessage('{"type":"guess","letter":"A"}')).toEqual({
      type: 'guess',
      letter: 'A',
    });
  });

  it('rejects malformed or unknown messages', () => {
    expect(parseClientMessage('not json')).toBeNull();
    expect(parseClientMessage('null')).toBeNull();
    expect(parseClientMessage('{"type":"unknown"}')).toBeNull();
    expect(parseClientMessage('{"type":"createRoom","visibility":"x","language":"en"}')).toBeNull();
    expect(parseClientMessage('{"type":"joinRoom"}')).toBeNull();
    expect(parseClientMessage('{"type":"guess"}')).toBeNull();
  });
});
