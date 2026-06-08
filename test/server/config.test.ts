import { describe, it, expect } from 'vitest';
import { loadConfig, roomUrl } from '../../src/server/config.js';

describe('loadConfig', () => {
  it('uses sensible defaults when no env is provided', () => {
    const config = loadConfig({});
    expect(config.host).toBe('0.0.0.0');
    expect(config.port).toBe(3000);
    // A wildcard bind host is not directly shareable, so it advertises localhost.
    expect(config.baseUrl).toBe('http://localhost:3000');
  });

  it('reads host and port from the environment', () => {
    const config = loadConfig({ HOST: '127.0.0.1', PORT: '8080' });
    expect(config.host).toBe('127.0.0.1');
    expect(config.port).toBe(8080);
    expect(config.baseUrl).toBe('http://127.0.0.1:8080');
  });

  it('omits the port from the advertised url for standard http/https ports', () => {
    expect(loadConfig({ HOST: 'example.com', PORT: '80' }).baseUrl).toBe(
      'http://example.com',
    );
  });

  it('prefers an explicit BASE_URL and strips a trailing slash', () => {
    const config = loadConfig({ BASE_URL: 'https://hangman.example.com/' });
    expect(config.baseUrl).toBe('https://hangman.example.com');
  });

  it('keeps an explicit BASE_URL without a trailing slash unchanged', () => {
    const config = loadConfig({ BASE_URL: 'https://hangman.example.com' });
    expect(config.baseUrl).toBe('https://hangman.example.com');
  });

  it('rejects a non-numeric port', () => {
    expect(() => loadConfig({ PORT: 'abc' })).toThrow(/invalid port/i);
  });

  it('rejects an out-of-range port', () => {
    expect(() => loadConfig({ PORT: '70000' })).toThrow(/invalid port/i);
    expect(() => loadConfig({ PORT: '0' })).toThrow(/invalid port/i);
  });
});

describe('roomUrl', () => {
  it('builds a shareable direct room link from the base url', () => {
    expect(roomUrl('http://localhost:3000', 'ABC123')).toBe(
      'http://localhost:3000/room/ABC123',
    );
  });
});
