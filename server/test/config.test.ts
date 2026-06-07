import { describe, expect, it } from 'vitest';
import { loadConfig, resolveBaseUrl, roomUrl } from '../src/config.js';

describe('loadConfig', () => {
  it('uses sensible defaults', () => {
    const config = loadConfig({});
    expect(config.host).toBe('0.0.0.0');
    expect(config.port).toBe(3000);
    expect(config.baseUrl).toBeNull();
  });

  it('reads host, port, and base URL from the environment', () => {
    const config = loadConfig({ HOST: '127.0.0.1', PORT: '8080', BASE_URL: 'https://play.example/' });
    expect(config.host).toBe('127.0.0.1');
    expect(config.port).toBe(8080);
    expect(config.baseUrl).toBe('https://play.example');
  });

  it('rejects an invalid port', () => {
    expect(() => loadConfig({ PORT: 'abc' })).toThrow();
  });
});

describe('resolveBaseUrl', () => {
  it('derives a local URL from the request host when unconfigured', () => {
    const config = loadConfig({});
    const base = resolveBaseUrl(config, undefined, '192.168.1.20:3000');
    expect(roomUrl(base, 'AB12')).toBe('http://192.168.1.20:3000/room/AB12');
  });

  it('honors a configured public base URL and forwarded protocol', () => {
    const config = loadConfig({ BASE_URL: 'https://gulch.example' });
    const base = resolveBaseUrl(config, 'https', 'gulch.example');
    expect(roomUrl(base, 'AB12')).toBe('https://gulch.example/room/AB12');
  });

  it('uses the forwarded protocol for hosted reverse-proxy setups', () => {
    const config = loadConfig({});
    const base = resolveBaseUrl(config, 'https, http', 'gulch.example');
    expect(base).toBe('https://gulch.example');
  });
});
