'use strict';

const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const fs = require('fs');

test('Server serves public static assets', async (t) => {
  // We expect src/server.js to export a function or an object that starts the server
  // and returns the HTTP server instance.
  // Since src/server.js is not implemented yet, importing it or calling it will fail.
  const { startServer } = require('../src/server.js');
  
  // Start server on a dynamic port
  const server = await startServer(0);
  const address = server.address();
  const port = address.port;
  
  await t.test('GET / returns index.html', async () => {
    const res = await fetch(`http://localhost:${port}/`);
    assert.strictEqual(res.status, 200);
    const text = await res.text();
    assert.match(text, /<html/i);
    assert.match(text, /hangman/i);
  });

  // Close server
  await new Promise((resolve) => server.close(resolve));
});

test('startServer rejects on address in use error', async (t) => {
  const { startServer } = require('../src/server.js');
  
  // Start first server on dynamic port
  const server1 = await startServer(0);
  const port = server1.address().port;
  
  // Try to start second server on same port
  await assert.rejects(async () => {
    await startServer(port);
  }, (err) => {
    assert.strictEqual(err.code, 'EADDRINUSE');
    return true;
  });
  
  // Close first server
  await new Promise((resolve) => server1.close(resolve));
});

