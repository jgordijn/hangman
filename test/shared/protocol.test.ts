import { describe, it, expect } from 'vitest';
import { parseClientMessage } from '../../src/shared/protocol.js';

describe('parseClientMessage', () => {
  it('rejects malformed JSON', () => {
    expect(parseClientMessage('{not json')).toBeNull();
  });

  it('rejects non-object payloads', () => {
    expect(parseClientMessage('42')).toBeNull();
    expect(parseClientMessage('null')).toBeNull();
  });

  it('rejects payloads without a string type', () => {
    expect(parseClientMessage(JSON.stringify({ foo: 1 }))).toBeNull();
    expect(parseClientMessage(JSON.stringify({ type: 5 }))).toBeNull();
  });

  it('rejects unknown message types', () => {
    expect(parseClientMessage(JSON.stringify({ type: 'explode' }))).toBeNull();
  });

  it('parses parameterless messages', () => {
    expect(parseClientMessage(JSON.stringify({ type: 'list-rooms' }))).toEqual({
      type: 'list-rooms',
    });
    expect(parseClientMessage(JSON.stringify({ type: 'rematch' }))).toEqual({
      type: 'rematch',
    });
    expect(parseClientMessage(JSON.stringify({ type: 'leave-room' }))).toEqual({
      type: 'leave-room',
    });
  });

  it('parses join-random with and without a name', () => {
    expect(parseClientMessage(JSON.stringify({ type: 'join-random' }))).toEqual({
      type: 'join-random',
      name: undefined,
    });
    expect(
      parseClientMessage(JSON.stringify({ type: 'join-random', name: '  Kid  ' })),
    ).toEqual({ type: 'join-random', name: 'Kid' });
  });

  it('drops blank names', () => {
    expect(
      parseClientMessage(JSON.stringify({ type: 'join-random', name: '   ' })),
    ).toEqual({ type: 'join-random', name: undefined });
    expect(
      parseClientMessage(JSON.stringify({ type: 'join-random', name: 7 })),
    ).toEqual({ type: 'join-random', name: undefined });
  });

  it('parses a valid create-room message', () => {
    expect(
      parseClientMessage(
        JSON.stringify({
          type: 'create-room',
          visibility: 'public',
          language: 'nl',
          name: 'Belle',
        }),
      ),
    ).toEqual({
      type: 'create-room',
      visibility: 'public',
      language: 'nl',
      name: 'Belle',
    });
  });

  it('rejects create-room with invalid visibility or language', () => {
    expect(
      parseClientMessage(
        JSON.stringify({ type: 'create-room', visibility: 'secret', language: 'nl' }),
      ),
    ).toBeNull();
    expect(
      parseClientMessage(
        JSON.stringify({ type: 'create-room', visibility: 'public', language: 'fr' }),
      ),
    ).toBeNull();
  });

  it('parses a valid join-room message and rejects an empty room id', () => {
    expect(
      parseClientMessage(JSON.stringify({ type: 'join-room', roomId: 'ABC123' })),
    ).toEqual({ type: 'join-room', roomId: 'ABC123', name: undefined });
    expect(
      parseClientMessage(JSON.stringify({ type: 'join-room', roomId: '' })),
    ).toBeNull();
    expect(parseClientMessage(JSON.stringify({ type: 'join-room' }))).toBeNull();
  });

  it('parses a guess and rejects a non-string letter', () => {
    expect(
      parseClientMessage(JSON.stringify({ type: 'guess', letter: 'a' })),
    ).toEqual({ type: 'guess', letter: 'a' });
    expect(parseClientMessage(JSON.stringify({ type: 'guess', letter: 9 }))).toBeNull();
  });
});
