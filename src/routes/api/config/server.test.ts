import { afterEach, describe, expect, it } from 'vitest';
import { GET } from './+server';

/**
 * Runtime verification for task 6.2: the shareable room link endpoint
 * must honour PUBLIC_BASE_URL for hosted deployments and fall back to
 * HOST/PORT for local laptop demos.
 */
describe('GET /api/config', () => {
	const originalEnv = { ...process.env };
	afterEach(() => {
		process.env = { ...originalEnv };
	});

	it('returns the default public base URL when no env is set', async () => {
		process.env = {};
		const res = GET();
		const body = await res.json();
		expect(body.publicBaseUrl).toBe('http://localhost:3000');
	});

	it('honours PUBLIC_BASE_URL for hosted deployments', async () => {
		process.env = { PUBLIC_BASE_URL: 'https://hangman.example.com' };
		const res = GET();
		const body = await res.json();
		expect(body.publicBaseUrl).toBe('https://hangman.example.com');
	});

	it('derives a LAN URL from HOST + PORT for local laptop demos', async () => {
		process.env = { HOST: '192.168.1.42', PORT: '4567' };
		const res = GET();
		const body = await res.json();
		expect(body.publicBaseUrl).toBe('http://192.168.1.42:4567');
	});
});

describe('GET /api/config — runtime branches', () => {
	it('falls back to process.env when Bun.env is unavailable', async () => {
		const g = globalThis as { Bun?: unknown };
		const saved = g.Bun;
		delete g.Bun;
		process.env = { PUBLIC_BASE_URL: 'https://no-bun.example.com' };
		try {
			const res = GET();
			const body = await res.json();
			expect(body.publicBaseUrl).toBe('https://no-bun.example.com');
		} finally {
			g.Bun = saved;
		}
	});

	it('uses an empty env object when neither Bun nor process are available', async () => {
		const g = globalThis as { Bun?: unknown; process?: unknown };
		const savedBun = g.Bun;
		const savedProc = g.process;
		delete g.Bun;
		delete g.process;
		try {
			const res = GET();
			const body = await res.json();
			expect(body.publicBaseUrl).toBe('http://localhost:3000');
		} finally {
			g.Bun = savedBun;
			g.process = savedProc;
		}
	});
});
