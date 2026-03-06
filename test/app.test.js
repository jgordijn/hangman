import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import request from 'supertest';
import { io as ioClient } from 'socket.io-client';
import { createApp } from '../src/app.js';

async function startTestApp() {
  const config = {
    host: '127.0.0.1',
    port: 0,
    baseUrl: 'http://demo.test',
    roomTtlMs: 60_000,
  };

  const wordMap = {
    english: ['wagon', 'saloon'],
    dutch: ['fiets', 'kamer'],
  };
  const counters = {
    english: 0,
    dutch: 0,
  };

  const instance = createApp(config, {
    pickWord(language) {
      const list = wordMap[language] || wordMap.english;
      const value = list[counters[language] % list.length];
      counters[language] += 1;
      return value;
    },
  });

  await new Promise((resolve) => instance.server.listen(0, config.host, resolve));
  const address = instance.server.address();
  return {
    ...instance,
    url: `http://${config.host}:${address.port}`,
  };
}

function connectClient(baseUrl, auth) {
  return ioClient(baseUrl, {
    transports: ['websocket'],
    auth,
  });
}

test('public rooms are listed and private rooms stay hidden', async () => {
  const appInstance = await startTestApp();
  const http = request(appInstance.url);

  try {
    const publicResponse = await http.post('/api/rooms').send({
      name: 'Jeroen',
      visibility: 'public',
      language: 'english',
    });

    assert.equal(publicResponse.status, 201);
    assert.match(publicResponse.body.room.joinUrl, /^http:\/\/demo\.test\/room\//);
    assert.equal(publicResponse.body.room.language, 'english');

    const privateResponse = await http.post('/api/rooms').send({
      name: 'Ada',
      visibility: 'private',
      language: 'dutch',
    });

    assert.equal(privateResponse.status, 201);

    const lobbyResponse = await http.get('/api/rooms');
    assert.equal(lobbyResponse.status, 200);
    assert.equal(lobbyResponse.body.rooms.length, 1);
    assert.equal(lobbyResponse.body.rooms[0].visibility, 'public');
    assert.equal(lobbyResponse.body.rooms[0].language, 'english');
  } finally {
    await appInstance.close();
  }
});

test('random join uses eligible public rooms and removes full rooms from the lobby', async () => {
  const appInstance = await startTestApp();
  const http = request(appInstance.url);

  try {
    const created = await http.post('/api/rooms').send({
      name: 'Sheriff',
      visibility: 'public',
      language: 'english',
    });

    assert.equal(created.status, 201);

    const randomJoin = await http.post('/api/rooms/random/join').send({ name: 'Guest' });
    assert.equal(randomJoin.status, 200);
    assert.equal(randomJoin.body.room.status, 'playing');
    assert.equal(randomJoin.body.room.playerCount, 2);

    const lobbyResponse = await http.get('/api/rooms');
    assert.equal(lobbyResponse.body.rooms.length, 0);

    const unavailable = await http.post('/api/rooms/random/join').send({ name: 'Latecomer' });
    assert.equal(unavailable.status, 409);
  } finally {
    await appInstance.close();
  }
});

test('room updates sync over sockets, enforce turns, and rematch keeps the same language', async () => {
  const appInstance = await startTestApp();
  const http = request(appInstance.url);

  let hostSocket;
  let guestSocket;

  try {
    const created = await http.post('/api/rooms').send({
      name: 'Host',
      visibility: 'private',
      language: 'dutch',
    });
    const roomId = created.body.room.id;
    const host = created.body.player;

    const joined = await http.post(`/api/rooms/${roomId}/join`).send({ name: 'Guest' });
    const guest = joined.body.player;

    hostSocket = connectClient(appInstance.url, { roomId, playerId: host.id, token: host.token });
    guestSocket = connectClient(appInstance.url, { roomId, playerId: guest.id, token: guest.token });

    const [[hostInitial], [guestInitial]] = await Promise.all([once(hostSocket, 'room:update'), once(guestSocket, 'room:update')]);
    assert.equal(hostInitial.room.round.currentTurnPlayerId, host.id);
    assert.equal(guestInitial.room.round.currentTurnPlayerId, host.id);

    const firstUpdatePromise = Promise.all([once(hostSocket, 'room:update'), once(guestSocket, 'room:update')]);
    const firstGuess = await new Promise((resolve) => {
      hostSocket.emit('guess', { letter: 'f' }, resolve);
    });
    assert.equal(firstGuess.ok, true);

    const [[hostUpdate], [guestUpdate]] = await firstUpdatePromise;
    assert.deepEqual(hostUpdate.room.round.maskedWord, ['F', '_', '_', '_', '_']);
    assert.deepEqual(guestUpdate.room.round.maskedWord, ['F', '_', '_', '_', '_']);
    assert.equal(hostUpdate.room.round.currentTurnPlayerId, guest.id);

    const outOfTurn = await new Promise((resolve) => {
      hostSocket.emit('guess', { letter: 'i' }, resolve);
    });
    assert.equal(outOfTurn.ok, false);
    assert.match(outOfTurn.error, /turn/i);

    const alternatingGuesses = [
      [guestSocket, 'i'],
      [hostSocket, 'e'],
      [guestSocket, 't'],
      [hostSocket, 's'],
    ];

    for (const [socket, letter] of alternatingGuesses) {
      const updatePromise = Promise.all([once(hostSocket, 'room:update'), once(guestSocket, 'room:update')]);
      // eslint-disable-next-line no-await-in-loop
      const response = await new Promise((resolve) => {
        socket.emit('guess', { letter }, resolve);
      });
      assert.equal(response.ok, true);
      // eslint-disable-next-line no-await-in-loop
      await updatePromise;
    }

    const roomState = appInstance.store.toClientRoom(appInstance.store.getRoom(roomId), '');
    assert.equal(roomState.status, 'finished');
    assert.equal(roomState.round.outcome, 'won');
    assert.equal(roomState.language, 'dutch');
    assert.equal(roomState.round.currentTurnPlayerId, null);

    const rematchUpdatePromise = Promise.all([once(hostSocket, 'room:update'), once(guestSocket, 'room:update')]);
    const rematchResponse = await new Promise((resolve) => {
      guestSocket.emit('rematch', {}, resolve);
    });
    assert.equal(rematchResponse.ok, true);

    const [[hostRematch], [guestRematch]] = await rematchUpdatePromise;
    assert.equal(hostRematch.room.status, 'playing');
    assert.equal(guestRematch.room.status, 'playing');
    assert.equal(hostRematch.room.language, 'dutch');
    assert.equal(hostRematch.room.round.wrongCount, 0);
    assert.deepEqual(hostRematch.room.round.maskedWord, ['_', '_', '_', '_', '_']);
    assert.equal(hostRematch.room.round.currentTurnPlayerId, guest.id);
  } finally {
    hostSocket?.disconnect();
    guestSocket?.disconnect();
    await appInstance.close();
  }
});
