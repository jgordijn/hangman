import { describe, expect, it, vi } from 'vitest';
import { handleWebsocket } from './hooks.server';

type WS = {
	sent: string[];
	send: (data: string) => void;
	data: { session: ReturnType<typeof import('$lib/server/session-hub').SessionHub.prototype.connect> };
};

function fakeWs(): WS {
	const sent: string[] = [];
	return {
		sent,
		send: (d: string) => sent.push(d),
		data: undefined as never
	};
}

describe('hooks.server.handleWebsocket.upgrade', () => {
	const calls: Request[] = [];
	const upgrade = (req: Request) => {
		calls.push(req);
		return true;
	};

	it('upgrades requests whose pathname starts with /ws', () => {
		calls.length = 0;
		const req = new Request('http://x/ws/stream');
		expect(handleWebsocket.upgrade(req, upgrade)).toBe(true);
		expect(calls).toHaveLength(1);
	});

	it('does not upgrade other paths', () => {
		calls.length = 0;
		const req = new Request('http://x/api/rooms');
		expect(handleWebsocket.upgrade(req, upgrade)).toBe(false);
		expect(calls).toHaveLength(0);
	});
});

describe('hooks.server.handleWebsocket.open', () => {
	it('creates a session and sends the initial lobby frame', () => {
		const ws = fakeWs();
		handleWebsocket.open!(ws as never);
		expect(ws.data).toBeDefined();
		expect(ws.sent[0]).toMatch(/"type":"lobby"/);
	});
});

describe('hooks.server.handleWebsocket.message', () => {
	it('routes a valid JSON message to the session', () => {
		const ws = fakeWs();
		handleWebsocket.open!(ws as never);
		ws.sent.length = 0;
		handleWebsocket.message(
			ws as never,
			JSON.stringify({
				type: 'create-room',
				visibility: 'public',
				language: 'en',
				playerName: 'Joe'
			})
		);
		expect(ws.sent.some((s) => s.includes('"type":"joined"'))).toBe(true);
	});

	it('returns an error on invalid JSON', () => {
		const ws = fakeWs();
		handleWebsocket.open!(ws as never);
		ws.sent.length = 0;
		handleWebsocket.message(ws as never, 'not json');
		expect(ws.sent[0]).toMatch(/"code":"bad-message".*Invalid JSON/);
	});

	it('returns an error on schema-invalid JSON', () => {
		const ws = fakeWs();
		handleWebsocket.open!(ws as never);
		ws.sent.length = 0;
		handleWebsocket.message(ws as never, JSON.stringify({ type: 'unknown' }));
		expect(ws.sent[0]).toMatch(/"code":"bad-message"/);
	});

	it('accepts a Uint8Array payload', () => {
		const ws = fakeWs();
		handleWebsocket.open!(ws as never);
		ws.sent.length = 0;
		const bytes = new TextEncoder().encode(JSON.stringify({ type: 'join-random', playerName: 'X' }));
		handleWebsocket.message(ws as never, bytes);
		// Accepts the binary frame — either joins a room or reports no-rooms,
		// but never errors with bad-message.
		expect(ws.sent.some((s) => s.includes('"code":"bad-message"'))).toBe(false);
		expect(ws.sent.length).toBeGreaterThan(0);
	});
});

describe('hooks.server.handleWebsocket.close', () => {
	it('disconnects the session', () => {
		const ws = fakeWs();
		handleWebsocket.open!(ws as never);
		const disconnectSpy = vi.spyOn(ws.data.session, 'disconnect');
		handleWebsocket.close!(ws as never, 1000, 'bye');
		expect(disconnectSpy).toHaveBeenCalled();
	});
});
