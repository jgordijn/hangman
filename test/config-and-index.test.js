import assert from 'node:assert/strict';
import test from 'node:test';

import { createRuntimeConfig } from '../src/server/config.js';
import { startConfiguredServer } from '../src/server/index.js';

test('createRuntimeConfig provides defaults for local development', () => {
  const config = createRuntimeConfig({});

  assert.equal(config.host, '0.0.0.0');
  assert.equal(config.port, 3000);
  assert.equal(config.baseUrl, 'http://localhost:3000');
});

test('createRuntimeConfig honors configured host, port, and base URL', () => {
  const config = createRuntimeConfig({
    HOST: '127.0.0.1',
    PORT: '4567',
    BASE_URL: 'https://saloon.example/',
  });

  assert.equal(config.host, '127.0.0.1');
  assert.equal(config.port, 4567);
  assert.equal(config.baseUrl, 'https://saloon.example');
});

test('startConfiguredServer starts a server with the provided environment and logs its address', async () => {
  const messages = [];
  const started = await startConfiguredServer({
    env: {
      HOST: '127.0.0.1',
      PORT: '0',
      BASE_URL: 'https://saloon.example',
    },
    console: {
      log: (message) => messages.push(message),
    },
  });

  assert.equal(started.config.baseUrl, 'https://saloon.example');
  assert.match(messages[0], /Hanging Saloon listening on/);

  await started.close();
});

test('startConfiguredServer can fall back to process env and the global console', async () => {
  const originalHost = process.env.HOST;
  const originalPort = process.env.PORT;
  const originalBaseUrl = process.env.BASE_URL;
  const originalLog = console.log;
  const messages = [];

  process.env.HOST = '127.0.0.1';
  process.env.PORT = '0';
  process.env.BASE_URL = 'https://fallback.example';
  console.log = (message) => messages.push(message);

  try {
    const started = await startConfiguredServer();
    assert.equal(started.config.baseUrl, 'https://fallback.example');
    await started.close();
  } finally {
    console.log = originalLog;

    if (originalHost === undefined) {
      delete process.env.HOST;
    } else {
      process.env.HOST = originalHost;
    }

    if (originalPort === undefined) {
      delete process.env.PORT;
    } else {
      process.env.PORT = originalPort;
    }

    if (originalBaseUrl === undefined) {
      delete process.env.BASE_URL;
    } else {
      process.env.BASE_URL = originalBaseUrl;
    }
  }

  assert.match(messages[0], /Hanging Saloon listening on/);
});
