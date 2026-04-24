import assert from 'node:assert/strict';
import test from 'node:test';

import { createAppServer } from '../src/server/app.js';
import { createRoomStore } from '../src/server/room-store.js';

function createSequence(values) {
  const queue = [...values];
  return () => {
    assert.notEqual(queue.length, 0, 'sequence exhausted');
    return queue.shift();
  };
}

function createWordPicker(wordsByLanguage) {
  const queues = Object.fromEntries(
    Object.entries(wordsByLanguage).map(([language, words]) => [language, [...words]]),
  );

  return (language) => {
    const queue = queues[language] ?? [];
    assert.notEqual(queue.length, 0, `missing word for ${language}`);
    return queue.shift();
  };
}

async function startTestServer(options = {}) {
  const roomStore = createRoomStore({
    baseUrl: options.baseUrl ?? 'https://cowboys.example',
    createRoomId: createSequence(options.roomIds ?? ['room-1', 'room-2', 'room-3']),
    createPlayerId: createSequence(
      options.playerIds ?? ['host-1', 'guest-1', 'host-2', 'guest-2', 'guest-3'],
    ),
    pickWord: createWordPicker(
      options.words ?? {
        english: ['saloon', 'cactus', 'prairie'],
        dutch: ['fiets', 'water'],
      },
    ),
  });

  const app = createAppServer({
    config: {
      host: '127.0.0.1',
      port: 0,
      baseUrl: options.baseUrl ?? 'https://cowboys.example',
    },
    roomStore,
  });

  await app.start();
  return app;
}

async function postForm(origin, pathname, form, options = {}) {
  return fetch(new URL(pathname, origin), {
    method: 'POST',
    body: new URLSearchParams(form),
    redirect: options.redirect ?? 'manual',
  });
}

async function readStreamUntil(response, needle) {
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (!buffer.includes(needle)) {
    const { value, done } = await reader.read();
    if (done) {
      break;
    }
    buffer += decoder.decode(value, { stream: true });
  }

  reader.releaseLock();
  return buffer;
}

test('server renders the lobby, serves assets, and returns 404 for unknown routes', async () => {
  const app = await startTestServer();

  assert.equal(app.config.baseUrl, 'https://cowboys.example');

  try {
    const lobbyResponse = await fetch(new URL('/', app.origin));
    const cssResponse = await fetch(new URL('/assets/styles.css', app.origin));
    const jsResponse = await fetch(new URL('/assets/live-reload.js', app.origin));
    const missingResponse = await fetch(new URL('/missing', app.origin));

    assert.equal(lobbyResponse.status, 200);
    assert.match(await lobbyResponse.text(), /The Hanging Saloon/);

    assert.equal(cssResponse.status, 200);
    assert.match(await cssResponse.text(), /ambient-dust/);

    assert.equal(jsResponse.status, 200);
    assert.match(await jsResponse.text(), /bootLiveReload/);

    assert.equal(missingResponse.status, 404);
    assert.match(await missingResponse.text(), /Not Found/);
  } finally {
    await app.close();
  }
});

test('public room flow supports direct links, synchronized play, rematches, and leaving the table', async () => {
  const app = await startTestServer();

  try {
    const createResponse = await postForm(app.origin, '/rooms', {
      visibility: 'public',
      language: 'english',
    });
    assert.equal(createResponse.status, 303);

    const hostLocation = createResponse.headers.get('location');
    assert.match(hostLocation, /^\/room\/room-1\?player=host-1$/);

    const hostRoomResponse = await fetch(new URL(hostLocation, app.origin));
    assert.match(await hostRoomResponse.text(), /Waiting for a second cowpoke/);

    const guestJoinResponse = await fetch(new URL('/room/room-1', app.origin), {
      redirect: 'manual',
    });
    assert.equal(guestJoinResponse.status, 303);
    const guestLocation = guestJoinResponse.headers.get('location');
    assert.match(guestLocation, /^\/room\/room-1\?player=guest-1$/);

    const activeRoomResponse = await fetch(new URL(hostLocation, app.origin));
    assert.match(await activeRoomResponse.text(), /Your turn/);

    const outOfTurnResponse = await postForm(app.origin, '/room/room-1/guess', {
      playerId: 'guest-1',
      letter: 'a',
    });
    assert.match(outOfTurnResponse.headers.get('location'), /notice=out_of_turn/);

    await postForm(app.origin, '/room/room-1/guess', { playerId: 'host-1', letter: 's' });
    const duplicateResponse = await postForm(app.origin, '/room/room-1/guess', {
      playerId: 'guest-1',
      letter: 's',
    });
    assert.match(duplicateResponse.headers.get('location'), /notice=duplicate_guess/);

    await postForm(app.origin, '/room/room-1/guess', { playerId: 'guest-1', letter: 'z' });
    await postForm(app.origin, '/room/room-1/guess', { playerId: 'host-1', letter: 'a' });
    await postForm(app.origin, '/room/room-1/guess', { playerId: 'guest-1', letter: 'l' });
    await postForm(app.origin, '/room/room-1/guess', { playerId: 'host-1', letter: 'o' });
    await postForm(app.origin, '/room/room-1/guess', { playerId: 'guest-1', letter: 'u' });
    await postForm(app.origin, '/room/room-1/guess', { playerId: 'host-1', letter: 'n' });

    const finishedResponse = await fetch(new URL(hostLocation, app.origin));
    const finishedHtml = await finishedResponse.text();
    assert.match(finishedHtml, /Round won/);
    assert.match(finishedHtml, /Play Again/);

    const rematchTooSoonResponse = await postForm(app.origin, '/room/room-1/rematch', {
      playerId: 'guest-1',
    });
    assert.equal(rematchTooSoonResponse.status, 303);

    await postForm(app.origin, '/room/room-1/rematch', { playerId: 'host-1' });
    const rematchResponse = await fetch(new URL(hostLocation, app.origin));
    const rematchHtml = await rematchResponse.text();
    assert.match(rematchHtml, /English/);
    assert.doesNotMatch(rematchHtml, /Round won/);

    const leaveResponse = await postForm(app.origin, '/room/room-1/leave', {
      playerId: 'guest-1',
    });
    assert.equal(leaveResponse.status, 303);
    assert.equal(leaveResponse.headers.get('location'), '/?notice=table_left');

    const waitingAgainResponse = await fetch(new URL(hostLocation, app.origin));
    assert.match(await waitingAgainResponse.text(), /Waiting for a second cowpoke/);
  } finally {
    await app.close();
  }
});

test('guess submission redirects with a loss notice when the final wrong guess ends the round', async () => {
  const app = await startTestServer();

  try {
    const createResponse = await postForm(app.origin, '/rooms', {
      visibility: 'public',
      language: 'english',
    });
    const hostLocation = createResponse.headers.get('location');

    await fetch(new URL('/room/room-1', app.origin), { redirect: 'manual' });

    await postForm(app.origin, '/room/room-1/guess', { playerId: 'host-1', letter: 'x' });
    await postForm(app.origin, '/room/room-1/guess', { playerId: 'guest-1', letter: 'y' });
    await postForm(app.origin, '/room/room-1/guess', { playerId: 'host-1', letter: 'z' });
    await postForm(app.origin, '/room/room-1/guess', { playerId: 'guest-1', letter: 'b' });
    await postForm(app.origin, '/room/room-1/guess', { playerId: 'host-1', letter: 'c' });
    const finalGuessResponse = await postForm(app.origin, '/room/room-1/guess', {
      playerId: 'guest-1',
      letter: 'd',
    });

    assert.match(finalGuessResponse.headers.get('location'), /notice=round_lost/);

    const finishedPage = await fetch(new URL(hostLocation, app.origin));
    assert.match(await finishedPage.text(), /Round lost/);
  } finally {
    await app.close();
  }
});

test('private rooms stay out of the lobby, join-by-link works, and random join reports availability correctly', async () => {
  const app = await startTestServer();

  try {
    const privateCreateResponse = await postForm(app.origin, '/rooms', {
      visibility: 'private',
      language: 'dutch',
    });
    const privateLocation = privateCreateResponse.headers.get('location');

    const lobbyBeforeRandom = await fetch(new URL('/', app.origin));
    assert.doesNotMatch(await lobbyBeforeRandom.text(), /room-1/);

    const noRandomRoomResponse = await postForm(app.origin, '/join-random', {});
    assert.equal(noRandomRoomResponse.headers.get('location'), '/?notice=no_public_rooms');

    const joinByLinkResponse = await postForm(app.origin, '/join-by-link', {
      roomLink: 'https://cowboys.example/room/room-1',
    });
    assert.equal(joinByLinkResponse.headers.get('location'), '/room/room-1');

    const guestAutoJoinResponse = await fetch(new URL('/room/room-1', app.origin), {
      redirect: 'manual',
    });
    assert.match(guestAutoJoinResponse.headers.get('location'), /player=guest-1/);

    const fullRoomResponse = await fetch(new URL('/room/room-1', app.origin));
    assert.equal(fullRoomResponse.status, 409);
    assert.match(await fullRoomResponse.text(), /Room unavailable/);

    const invalidJoinByLinkResponse = await postForm(app.origin, '/join-by-link', {
      roomLink: 'not-a-room',
    });
    assert.equal(invalidJoinByLinkResponse.headers.get('location'), '/?notice=invalid_room_link');

    const emptyJoinByLinkResponse = await postForm(app.origin, '/join-by-link', {
      roomLink: '',
    });
    assert.equal(emptyJoinByLinkResponse.headers.get('location'), '/?notice=invalid_room_link');

    const wrongPathJoinByLinkResponse = await postForm(app.origin, '/join-by-link', {
      roomLink: 'https://cowboys.example/not-room/room-1',
    });
    assert.equal(wrongPathJoinByLinkResponse.headers.get('location'), '/?notice=invalid_room_link');

    const missingIdJoinByLinkResponse = await postForm(app.origin, '/join-by-link', {
      roomLink: 'https://cowboys.example/room/',
    });
    assert.equal(missingIdJoinByLinkResponse.headers.get('location'), '/?notice=invalid_room_link');

    const missingFieldJoinByLinkResponse = await postForm(app.origin, '/join-by-link', {});
    assert.equal(missingFieldJoinByLinkResponse.headers.get('location'), '/?notice=invalid_room_link');

    const malformedJoinByLinkResponse = await postForm(app.origin, '/join-by-link', {
      roomLink: 'http://',
    });
    assert.equal(malformedJoinByLinkResponse.headers.get('location'), '/?notice=invalid_room_link');

    await postForm(app.origin, '/rooms', {
      visibility: 'public',
      language: 'english',
    });
    const randomJoinResponse = await postForm(app.origin, '/join-random', {});
    assert.match(randomJoinResponse.headers.get('location'), /^\/room\/room-2\?player=guest-2$/);

    const publicRoomPage = await fetch(new URL(randomJoinResponse.headers.get('location'), app.origin));
    assert.match(await publicRoomPage.text(), /English/);
  } finally {
    await app.close();
  }
});

test('event streams broadcast lobby and room updates and reject invalid room subscriptions', async () => {
  const app = await startTestServer();

  try {
    const lobbyController = new AbortController();
    const lobbyResponsePromise = fetch(new URL('/events/lobby', app.origin), {
      signal: lobbyController.signal,
    });

    const createResponse = await postForm(app.origin, '/rooms', {
      visibility: 'public',
      language: 'english',
    });

    const lobbyResponse = await lobbyResponsePromise;
    assert.equal(lobbyResponse.status, 200);
    const lobbyChunk = await readStreamUntil(lobbyResponse, 'room_created');
    assert.match(lobbyChunk, /data: room_created/);
    lobbyController.abort();

    const invalidEventsResponse = await fetch(new URL('/room/room-1/events', app.origin));
    assert.equal(invalidEventsResponse.status, 403);

    const invalidNamedEventsResponse = await fetch(new URL('/room/room-1/events?player=stranger', app.origin));
    assert.equal(invalidNamedEventsResponse.status, 403);

    const roomController = new AbortController();
    const roomResponsePromise = fetch(new URL('/room/room-1/events?player=host-1', app.origin), {
      signal: roomController.signal,
    });

    await fetch(new URL('/room/room-1', app.origin), { redirect: 'manual' });

    const roomResponse = await roomResponsePromise;
    assert.equal(roomResponse.status, 200);
    const roomChunk = await readStreamUntil(roomResponse, 'room_joined');
    assert.match(roomChunk, /data: room_joined/);
    roomController.abort();

    const roomNoticeResponse = await fetch(new URL('/room/missing-room', app.origin));
    assert.equal(roomNoticeResponse.status, 404);
    assert.match(await roomNoticeResponse.text(), /Room unavailable/);
  } finally {
    await app.close();
  }
});

test('room auto-join failures render the unavailable page', async () => {
  const roomStore = {
    getRoom: () => ({ id: 'room-1', status: 'waiting', players: [{}] }),
    joinRoom: () => {
      const error = new Error('room_unavailable');
      error.code = 'room_unavailable';
      throw error;
    },
    listPublicRooms: () => [],
    subscribeLobby: () => () => {},
    isPlayerInRoom: () => false,
    subscribeRoom: () => () => {},
    createRoom: () => {
      throw new Error('not used');
    },
    joinRandomRoom: () => {
      throw new Error('not used');
    },
    submitGuess: () => {
      throw new Error('not used');
    },
    startRematch: () => {
      throw new Error('not used');
    },
    leaveRoom: () => {
      throw new Error('not used');
    },
  };

  const app = createAppServer({
    config: {
      host: '127.0.0.1',
      port: 0,
      baseUrl: 'https://cowboys.example',
    },
    roomStore,
  });

  await app.start();

  try {
    const response = await fetch(new URL('/room/room-1', app.origin));
    assert.equal(response.status, 409);
    assert.match(await response.text(), /Room unavailable/);
  } finally {
    await app.close();
  }
});

test('closing the app server twice is harmless', async () => {
  const app = await startTestServer();

  await app.close();
  await app.close();
});

test('app falls back to default room options and handles invalid room requests', async () => {
  const app = await startTestServer();

  try {
    const createResponse = await postForm(app.origin, '/rooms', {
      visibility: 'mystery',
      language: 'martian',
    });
    const hostLocation = createResponse.headers.get('location');
    const hostPage = await fetch(new URL(hostLocation, app.origin));
    const hostHtml = await hostPage.text();

    assert.match(hostHtml, /English · Public/);

    const invalidPlayerResponse = await fetch(new URL('/room/room-1?player=intruder', app.origin));
    assert.equal(invalidPlayerResponse.status, 409);

    const unknownActionResponse = await postForm(app.origin, '/room/room-1/dance', {
      playerId: 'host-1',
    });
    assert.equal(unknownActionResponse.status, 404);

    const missingPlayerGuessResponse = await postForm(app.origin, '/room/room-1/guess', {
      letter: 'a',
    });
    assert.match(missingPlayerGuessResponse.headers.get('location'), /player=&notice=round_not_active/);

    const unknownRoomGetResponse = await fetch(new URL('/room/room-1/guess', app.origin));
    assert.equal(unknownRoomGetResponse.status, 404);

    const shortRoomPostResponse = await postForm(app.origin, '/room/room-1', {});
    assert.equal(shortRoomPostResponse.status, 404);
  } finally {
    await app.close();
  }
});

test('app reports a loopback origin when listening on all interfaces', async () => {
  const app = createAppServer({
    config: {
      host: '0.0.0.0',
      port: 0,
      baseUrl: 'https://cowboys.example',
    },
  });

  await app.start();

  try {
    assert.match(app.origin, /^http:\/\/127\.0\.0\.1:/);
  } finally {
    await app.close();
  }
});

test('join-random falls back to a generic unavailable notice for unknown store errors', async () => {
  const roomStore = {
    listPublicRooms: () => [],
    joinRandomRoom: () => {
      const error = new Error('mystery');
      error.code = 'mystery';
      throw error;
    },
    subscribeLobby: () => () => {},
    getRoom: () => null,
    isPlayerInRoom: () => false,
    subscribeRoom: () => () => {},
    createRoom: () => {
      throw new Error('not used');
    },
    joinRoom: () => {
      throw new Error('not used');
    },
    submitGuess: () => {
      throw new Error('not used');
    },
    startRematch: () => {
      throw new Error('not used');
    },
    leaveRoom: () => {
      throw new Error('not used');
    },
  };

  const app = createAppServer({
    config: {
      host: '127.0.0.1',
      port: 0,
      baseUrl: 'https://cowboys.example',
    },
    roomStore,
  });

  await app.start();

  try {
    const response = await postForm(app.origin, '/join-random', {});
    assert.equal(response.headers.get('location'), '/?notice=room_unavailable');
  } finally {
    await app.close();
  }
});

test('waiting rooms with no free seat render as unavailable instead of auto-joining', async () => {
  const roomStore = {
    getRoom: () => ({ id: 'room-1', status: 'waiting', players: [{}, {}] }),
    listPublicRooms: () => [],
    subscribeLobby: () => () => {},
    isPlayerInRoom: () => false,
    subscribeRoom: () => () => {},
    createRoom: () => {
      throw new Error('not used');
    },
    joinRoom: () => {
      throw new Error('should not attempt to auto-join a full waiting room');
    },
    joinRandomRoom: () => {
      throw new Error('not used');
    },
    submitGuess: () => {
      throw new Error('not used');
    },
    startRematch: () => {
      throw new Error('not used');
    },
    leaveRoom: () => {
      throw new Error('not used');
    },
  };

  const app = createAppServer({
    config: {
      host: '127.0.0.1',
      port: 0,
      baseUrl: 'https://cowboys.example',
    },
    roomStore,
  });

  await app.start();

  try {
    const response = await fetch(new URL('/room/room-1', app.origin));
    assert.equal(response.status, 409);
    assert.match(await response.text(), /Room unavailable/);
  } finally {
    await app.close();
  }
});
