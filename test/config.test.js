import { describe, it, expect } from 'vitest';
import { loadConfig } from '../server/config.js';

describe('runtime configuration', () => {
  it('provides local defaults suitable for laptop demos', () => {
    const config = loadConfig({});
    expect(config).toEqual({
      host: '0.0.0.0',
      port: 3000,
      baseUrl: 'http://localhost:3000',
    });
  });

  it('reads host, port, and base URL from the environment', () => {
    const config = loadConfig({
      HOST: '127.0.0.1',
      PORT: '8080',
      BASE_URL: 'https://hangman.example.com',
    });
    expect(config).toEqual({
      host: '127.0.0.1',
      port: 8080,
      baseUrl: 'https://hangman.example.com',
    });
  });

  it('derives the default base URL from a custom port', () => {
    const config = loadConfig({ PORT: '4000' });
    expect(config.baseUrl).toBe('http://localhost:4000');
  });

  it('strips trailing slashes from the advertised base URL so room links join cleanly', () => {
    const config = loadConfig({ BASE_URL: 'https://hangman.example.com/' });
    expect(config.baseUrl).toBe('https://hangman.example.com');
  });

  it('rejects a port that is not a number', () => {
    expect(() => loadConfig({ PORT: 'saloon' })).toThrow(/PORT/);
  });
});
