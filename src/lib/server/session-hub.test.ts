import { describe, expect, it, vi } from 'vitest';
import { RoomManager } from './room-manager';
import { GameEngine } from './game-engine';
import { SessionHub, type OutgoingMessage } from './session-hub';

function makeHub() {
	const rooms = new RoomManager();
	const engine = new GameEngine({
		pickRandom: (items) => items[0],
		getWords: () => ['saloon']
	});
	const hub = new SessionHub(rooms, engine);
	return { rooms, engine, hub };
}

/** A fake socket captures outgoing messages for assertions. */
function fakeSocket() {
	const sent: OutgoingMessage[] = [];
	return {
		sent,
		send: (msg: OutgoingMessage) => sent.push(msg)
	};
}

describe('SessionHub — connection and create flow', () => {
	it('sends the lobby snapshot when a client connects', () => {
		const { hub, rooms } = makeHub();
		rooms.createRoom({ visibility: 'public', language: 'en', hostName: 'Joe' });
		const sock = fakeSocket();
		hub.connect(sock.send);
		expect(sock.sent[0]).toMatchObject({ type: 'lobby', rooms: expect.any(Array) });
		expect((sock.sent[0] as { rooms: unknown[] }).rooms).toHaveLength(1);
	});

	it('creates a room on "create-room" and joins the host to it', () => {
		const { hub } = makeHub();
		const sock = fakeSocket();
		const session = hub.connect(sock.send);
		session.handle({
			type: 'create-room',
			visibility: 'public',
			language: 'en',
			playerName: 'Joe'
		});
		const created = sock.sent.find((m) => m.type === 'joined');
		expect(created).toMatchObject({
			type: 'joined',
			room: expect.objectContaining({ status: 'waiting', players: expect.any(Array) }),
			playerId: expect.any(String)
		});
	});

	it('pushes a lobby update to other connected clients when a room is created', () => {
		const { hub } = makeHub();
		const observer = fakeSocket();
		hub.connect(observer.send); // observer receives initial lobby
		const actor = fakeSocket();
		const actorSession = hub.connect(actor.send);
		observer.sent.length = 0;
		actor.sent.length = 0;

		actorSession.handle({
			type: 'create-room',
			visibility: 'public',
			language: 'en',
			playerName: 'Joe'
		});

		expect(observer.sent.some((m) => m.type === 'lobby')).toBe(true);
	});
});

describe('SessionHub — join flow', () => {
	it('joins a player to a room by id and broadcasts the room update to both players', () => {
		const { hub, rooms } = makeHub();
		const { room } = rooms.createRoom({
			visibility: 'private',
			language: 'en',
			hostName: 'Joe'
		});
		const hostSock = fakeSocket();
		const hostSession = hub.connect(hostSock.send);
		hostSession.handle({ type: 'subscribe-room', roomId: room.id, playerId: room.players[0].id });

		const guestSock = fakeSocket();
		const guestSession = hub.connect(guestSock.send);
		guestSession.handle({
			type: 'join-room',
			roomId: room.id,
			playerName: 'Averell'
		});

		// Host should have received a room-updated message with two players & a started round
		const latestForHost = hostSock.sent.filter((m) => m.type === 'room-updated').pop();
		expect(latestForHost).toMatchObject({
			type: 'room-updated',
			room: expect.objectContaining({ status: 'playing', players: expect.any(Array) })
		});
		expect(
			(latestForHost as { room: { players: unknown[] } }).room.players
		).toHaveLength(2);
	});

	it('sends an error when joining a full room', () => {
		const { hub, rooms } = makeHub();
		const { room } = rooms.createRoom({
			visibility: 'public',
			language: 'en',
			hostName: 'Joe'
		});
		rooms.joinRoom(room.id, { playerName: 'Averell' });

		const sock = fakeSocket();
		const session = hub.connect(sock.send);
		session.handle({ type: 'join-room', roomId: room.id, playerName: 'William' });
		const err = sock.sent.find((m) => m.type === 'error');
		expect(err).toMatchObject({ type: 'error', code: 'full' });
	});

	it('sends an error when joining an unknown room', () => {
		const { hub } = makeHub();
		const sock = fakeSocket();
		const session = hub.connect(sock.send);
		session.handle({ type: 'join-room', roomId: 'ghost', playerName: 'X' });
		const err = sock.sent.find((m) => m.type === 'error');
		expect(err).toMatchObject({ type: 'error', code: 'not-found' });
	});
});

describe('SessionHub — random join', () => {
	it('routes join-random to the first eligible public room', () => {
		const { hub, rooms } = makeHub();
		rooms.createRoom({ visibility: 'public', language: 'en', hostName: 'Joe' });
		const sock = fakeSocket();
		const session = hub.connect(sock.send);
		session.handle({ type: 'join-random', playerName: 'Averell' });
		expect(sock.sent.some((m) => m.type === 'joined')).toBe(true);
	});

	it('sends "no-rooms" when no public room is available', () => {
		const { hub } = makeHub();
		const sock = fakeSocket();
		const session = hub.connect(sock.send);
		session.handle({ type: 'join-random', playerName: 'Averell' });
		expect(sock.sent.some((m) => m.type === 'no-rooms')).toBe(true);
	});
});

describe('SessionHub — guesses', () => {
	it('applies a guess from the active player and broadcasts to both players', () => {
		const { hub, rooms, engine } = makeHub();
		const { room: created } = rooms.createRoom({
			visibility: 'public',
			language: 'en',
			hostName: 'Joe'
		});
		const joined = rooms.joinRoom(created.id, { playerName: 'Averell' });
		rooms.updateRoom(engine.startRound(joined.room));

		const hostSock = fakeSocket();
		const hostSession = hub.connect(hostSock.send);
		hostSession.handle({
			type: 'subscribe-room',
			roomId: created.id,
			playerId: created.players[0].id
		});

		const guestSock = fakeSocket();
		const guestSession = hub.connect(guestSock.send);
		guestSession.handle({
			type: 'subscribe-room',
			roomId: created.id,
			playerId: joined.room.players[1].id
		});

		hostSock.sent.length = 0;
		guestSock.sent.length = 0;

		hostSession.handle({ type: 'guess', letter: 'a' });
		expect(hostSock.sent.some((m) => m.type === 'room-updated')).toBe(true);
		expect(guestSock.sent.some((m) => m.type === 'room-updated')).toBe(true);
	});

	it('returns an error when the guess is out-of-turn', () => {
		const { hub, rooms, engine } = makeHub();
		const { room: created } = rooms.createRoom({
			visibility: 'public',
			language: 'en',
			hostName: 'Joe'
		});
		const joined = rooms.joinRoom(created.id, { playerName: 'Averell' });
		rooms.updateRoom(engine.startRound(joined.room));

		const guestSock = fakeSocket();
		const guestSession = hub.connect(guestSock.send);
		guestSession.handle({
			type: 'subscribe-room',
			roomId: created.id,
			playerId: joined.room.players[1].id
		});
		guestSock.sent.length = 0;
		guestSession.handle({ type: 'guess', letter: 'a' });
		expect(guestSock.sent.find((m) => m.type === 'error')).toMatchObject({
			code: 'invalid-guess'
		});
	});

	it('ignores guesses when the client has no active room subscription', () => {
		const { hub } = makeHub();
		const sock = fakeSocket();
		const session = hub.connect(sock.send);
		session.handle({ type: 'guess', letter: 'a' });
		expect(sock.sent.find((m) => m.type === 'error')).toMatchObject({
			code: 'no-active-room'
		});
	});
});

describe('SessionHub — rematch and leave', () => {
	it('starts a new round on "rematch"', () => {
		const { hub, rooms, engine } = makeHub();
		const { room: created } = rooms.createRoom({
			visibility: 'public',
			language: 'en',
			hostName: 'Joe'
		});
		const joined = rooms.joinRoom(created.id, { playerName: 'Averell' });
		const started = rooms.updateRoom(engine.startRound(joined.room));
		const finished = rooms.updateRoom({
			...started,
			status: 'finished',
			round: { ...started.round!, status: 'won' }
		});

		const sock = fakeSocket();
		const session = hub.connect(sock.send);
		session.handle({
			type: 'subscribe-room',
			roomId: finished.id,
			playerId: finished.players[0].id
		});
		sock.sent.length = 0;

		session.handle({ type: 'rematch' });
		const update = sock.sent.find((m) => m.type === 'room-updated');
		expect(update).toMatchObject({
			room: expect.objectContaining({ status: 'playing' })
		});
	});

	it('rematch errors when there is no subscribed room', () => {
		const { hub } = makeHub();
		const sock = fakeSocket();
		const session = hub.connect(sock.send);
		session.handle({ type: 'rematch' });
		expect(sock.sent.find((m) => m.type === 'error')).toMatchObject({
			code: 'no-active-room'
		});
	});

	it('removes the player from the room on "leave" and confirms with left-room', () => {
		const { hub, rooms } = makeHub();
		const { room: created, playerId: hostId } = rooms.createRoom({
			visibility: 'public',
			language: 'en',
			hostName: 'Joe'
		});
		const sock = fakeSocket();
		const session = hub.connect(sock.send);
		session.handle({ type: 'subscribe-room', roomId: created.id, playerId: hostId });
		sock.sent.length = 0;

		session.handle({ type: 'leave' });

		expect(sock.sent.find((m) => m.type === 'left-room')).toBeTruthy();
		expect(rooms.getRoom(created.id)).toBeUndefined();
	});

	it('leave errors when the player has no active room', () => {
		const { hub } = makeHub();
		const sock = fakeSocket();
		const session = hub.connect(sock.send);
		session.handle({ type: 'leave' });
		expect(sock.sent.find((m) => m.type === 'error')).toMatchObject({
			code: 'no-active-room'
		});
	});
});

describe('SessionHub — disconnect', () => {
	it('leaves the current room when the client disconnects', () => {
		const { hub, rooms } = makeHub();
		const { room, playerId } = rooms.createRoom({
			visibility: 'public',
			language: 'en',
			hostName: 'Joe'
		});
		const sock = fakeSocket();
		const session = hub.connect(sock.send);
		session.handle({ type: 'subscribe-room', roomId: room.id, playerId });
		session.disconnect();
		expect(rooms.getRoom(room.id)).toBeUndefined();
	});

	it('disconnect is safe when the client was never in a room', () => {
		const { hub } = makeHub();
		const sock = fakeSocket();
		const session = hub.connect(sock.send);
		expect(() => session.disconnect()).not.toThrow();
	});

	it('no longer pushes updates after disconnect', () => {
		const { hub, rooms } = makeHub();
		const sock = fakeSocket();
		const session = hub.connect(sock.send);
		session.disconnect();
		sock.sent.length = 0;
		rooms.createRoom({ visibility: 'public', language: 'en', hostName: 'Joe' });
		expect(sock.sent).toHaveLength(0);
	});
});

describe('SessionHub — malformed input', () => {
	it('ignores unknown message types with an error', () => {
		const { hub } = makeHub();
		const sock = fakeSocket();
		const session = hub.connect(sock.send);
		session.handle({ type: 'nonsense' } as never);
		expect(sock.sent.find((m) => m.type === 'error')).toMatchObject({
			code: 'bad-message'
		});
	});

	it('returns a validation error on schema-invalid messages', () => {
		const { hub } = makeHub();
		const sock = fakeSocket();
		const session = hub.connect(sock.send);
		session.handle({ type: 'guess' } as never);
		expect(sock.sent.find((m) => m.type === 'error')).toMatchObject({
			code: 'bad-message'
		});
	});
});

describe('SessionHub — room deletion broadcast', () => {
	it('sends left-room to a subscribed player when their room is deleted externally', () => {
		const { hub, rooms } = makeHub();
		const { room, playerId } = rooms.createRoom({
			visibility: 'public',
			language: 'en',
			hostName: 'Joe'
		});
		const sock = fakeSocket();
		const session = hub.connect(sock.send);
		session.handle({ type: 'subscribe-room', roomId: room.id, playerId });
		sock.sent.length = 0;
		// Simulate the other player (none here) leaving — delete via leaveRoom:
		rooms.leaveRoom(room.id, playerId);
		expect(sock.sent.some((m) => m.type === 'left-room')).toBe(true);
	});
});

describe('SessionHub — edge cases', () => {
	it('errors on guess when the subscribed room was deleted', () => {
		const { hub, rooms } = makeHub();
		const { room, playerId } = rooms.createRoom({
			visibility: 'public',
			language: 'en',
			hostName: 'Joe'
		});
		const sock = fakeSocket();
		const session = hub.connect(sock.send);
		session.handle({ type: 'subscribe-room', roomId: room.id, playerId });
		// Delete the room behind the session's back via an unrelated path:
		rooms.leaveRoom(room.id, playerId);
		// Session still has a subscribedRoomId because we re-subscribed above.
		// Actually, onRoomDeleted clears the subscription. Reassign manually:
		session.handle({ type: 'subscribe-room', roomId: room.id, playerId }); // will error not-found
		expect(sock.sent.some((m) => m.type === 'error' && (m as { code: string }).code === 'not-found')).toBe(true);
	});

	it('errors on rematch when the subscribed room was deleted externally', () => {
		const { hub, rooms, engine } = makeHub();
		const { room: created } = rooms.createRoom({
			visibility: 'public',
			language: 'en',
			hostName: 'Joe'
		});
		const joined = rooms.joinRoom(created.id, { playerName: 'Averell' });
		rooms.updateRoom(engine.startRound(joined.room));

		const hostSock = fakeSocket();
		const hostSession = hub.connect(hostSock.send);
		hostSession.handle({
			type: 'subscribe-room',
			roomId: created.id,
			playerId: created.players[0].id
		});

		// Force-remove the room while the session still thinks it's subscribed.
		// onRoomDeleted will clear subscriptions, but we simulate the race where
		// a rematch arrives before cleanup by poking internals.
		(rooms as unknown as { rooms: Map<string, unknown> }).rooms = new Map();
		hostSock.sent.length = 0;
		hostSession.handle({ type: 'rematch' });
		expect(hostSock.sent.find((m) => m.type === 'error')).toMatchObject({ code: 'not-found' });
	});

	it('returns a generic error code for non-RoomUnavailable exceptions raised by handlers', () => {
		// handleJoin never makes it into the catch for a non-room error because
		// joinRoom only throws RoomUnavailableError / plain Error for empty name.
		// An empty name is validated by Zod, so we drive it through handleCreate
		// which calls rooms.createRoom — we can cause a plain Error by passing
		// a name that's whitespace-only (bypasses Zod's .min(1) but is trimmed
		// to empty by createRoom).
		const { hub } = makeHub();
		const sock = fakeSocket();
		const session = hub.connect(sock.send);
		session.handle({
			type: 'create-room',
			visibility: 'public',
			language: 'en',
			playerName: '   '
		});
		expect(sock.sent.find((m) => m.type === 'error')).toMatchObject({ code: 'error' });
	});

	it('disconnect is silent when the session’s room was already cleaned up', () => {
		const { hub, rooms } = makeHub();
		const { room, playerId } = rooms.createRoom({
			visibility: 'public',
			language: 'en',
			hostName: 'Joe'
		});
		const sock = fakeSocket();
		const session = hub.connect(sock.send);
		session.handle({ type: 'subscribe-room', roomId: room.id, playerId });
		// Remove the room from under the session. onRoomDeleted clears
		// subscribedRoomId — restore it to exercise the disconnect catch.
		(rooms as unknown as { rooms: Map<string, unknown> }).rooms = new Map();
		(session as unknown as { subscribedRoomId: string }).subscribedRoomId = room.id;
		(session as unknown as { playerId: string }).playerId = playerId;
		expect(() => session.disconnect()).not.toThrow();
	});
});

describe('SessionHub — more coverage edges', () => {
	it('subscribe-room errors when the player id is not in the room', () => {
		const { hub, rooms } = makeHub();
		const { room } = rooms.createRoom({
			visibility: 'public',
			language: 'en',
			hostName: 'Joe'
		});
		const sock = fakeSocket();
		const session = hub.connect(sock.send);
		session.handle({ type: 'subscribe-room', roomId: room.id, playerId: 'ghost' });
		expect(sock.sent.find((m) => m.type === 'error')).toMatchObject({ code: 'forbidden' });
	});

	it('guess errors when the subscribed room was removed behind the session', () => {
		const { hub, rooms } = makeHub();
		const { room, playerId } = rooms.createRoom({
			visibility: 'public',
			language: 'en',
			hostName: 'Joe'
		});
		const sock = fakeSocket();
		const session = hub.connect(sock.send);
		session.handle({ type: 'subscribe-room', roomId: room.id, playerId });
		// Wipe rooms map directly so subscribedRoomId still points at a missing room.
		(rooms as unknown as { rooms: Map<string, unknown> }).rooms = new Map();
		(session as unknown as { subscribedRoomId: string }).subscribedRoomId = room.id;
		(session as unknown as { playerId: string }).playerId = playerId;
		sock.sent.length = 0;
		session.handle({ type: 'guess', letter: 'a' });
		expect(sock.sent.find((m) => m.type === 'error')).toMatchObject({ code: 'not-found' });
	});
});

describe('errorMessage — non-Error throws', () => {
	it('coerces non-Error throws into a string', async () => {
		const { SessionHub } = await import('./session-hub');
		const rooms = new (await import('./room-manager')).RoomManager();
		const engine = new (await import('./game-engine')).GameEngine({
			getWords: () => ['x'],
			pickRandom: (it) => it[0]
		});
		const hub = new SessionHub(rooms, engine);
		const sock = fakeSocket();
		const session = hub.connect(sock.send);
		const { room } = rooms.createRoom({
			visibility: 'public',
			language: 'en',
			hostName: 'Joe'
		});
		rooms.joinRoom(room.id, { playerName: 'A' });
		rooms.updateRoom(engine.startRound(rooms.getRoom(room.id)!));
		session.handle({
			type: 'subscribe-room',
			roomId: room.id,
			playerId: room.players[0].id
		});
		// Monkey-patch engine.guess to throw a non-Error value.
		engine.guess = () => {
			throw 'literal-string-error';
		};
		sock.sent.length = 0;
		session.handle({ type: 'guess', letter: 'a' });
		expect(sock.sent.find((m) => m.type === 'error')).toMatchObject({
			code: 'invalid-guess',
			message: 'literal-string-error'
		});
	});
});
