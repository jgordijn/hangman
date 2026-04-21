import { describe, expect, it } from 'vitest';
import { loadConfig, roomLink } from './config';

describe('loadConfig', () => {
	it('uses defaults when no env vars are set', () => {
		const cfg = loadConfig({});
		expect(cfg).toEqual({
			host: '0.0.0.0',
			port: 3000,
			publicBaseUrl: 'http://localhost:3000'
		});
	});

	it('reads HOST, PORT, and PUBLIC_BASE_URL from env', () => {
		const cfg = loadConfig({
			HOST: '127.0.0.1',
			PORT: '8080',
			PUBLIC_BASE_URL: 'https://hangman.example.com'
		});
		expect(cfg).toEqual({
			host: '127.0.0.1',
			port: 8080,
			publicBaseUrl: 'https://hangman.example.com'
		});
	});

	it('derives publicBaseUrl from host and port when PUBLIC_BASE_URL is unset', () => {
		const cfg = loadConfig({ HOST: '192.168.1.42', PORT: '4000' });
		expect(cfg.publicBaseUrl).toBe('http://192.168.1.42:4000');
	});

	it('substitutes "localhost" for 0.0.0.0 in the derived public base URL', () => {
		const cfg = loadConfig({ HOST: '0.0.0.0', PORT: '4000' });
		expect(cfg.publicBaseUrl).toBe('http://localhost:4000');
	});

	it('strips a trailing slash from PUBLIC_BASE_URL', () => {
		const cfg = loadConfig({ PUBLIC_BASE_URL: 'https://example.com/' });
		expect(cfg.publicBaseUrl).toBe('https://example.com');
	});

	it('rejects a non-numeric PORT', () => {
		expect(() => loadConfig({ PORT: 'not-a-port' })).toThrow(/PORT/);
	});

	it('rejects a PORT outside 1–65535', () => {
		expect(() => loadConfig({ PORT: '0' })).toThrow(/PORT/);
		expect(() => loadConfig({ PORT: '70000' })).toThrow(/PORT/);
	});

	it('rejects an empty HOST', () => {
		expect(() => loadConfig({ HOST: '' })).toThrow(/HOST/);
	});

	it('rejects a PUBLIC_BASE_URL that is not a valid URL', () => {
		expect(() => loadConfig({ PUBLIC_BASE_URL: 'not a url' })).toThrow(/PUBLIC_BASE_URL/);
	});
});

describe('roomLink', () => {
	it('joins the room id to the configured public base URL', () => {
		const cfg = loadConfig({ PUBLIC_BASE_URL: 'https://hangman.example.com' });
		expect(roomLink(cfg, 'abc123')).toBe('https://hangman.example.com/room/abc123');
	});

	it('handles a base URL with a trailing slash', () => {
		const cfg = loadConfig({ PUBLIC_BASE_URL: 'https://hangman.example.com/' });
		expect(roomLink(cfg, 'abc123')).toBe('https://hangman.example.com/room/abc123');
	});

	it('rejects empty room ids', () => {
		const cfg = loadConfig({});
		expect(() => roomLink(cfg, '')).toThrow(/roomId/);
	});
});
