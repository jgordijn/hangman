import assert from 'node:assert/strict';
import test from 'node:test';

import { bootLiveReload, connectLiveReload } from '../src/client/live-reload.js';

test('connectLiveReload returns null when there is no endpoint to subscribe to', () => {
  const result = connectLiveReload({
    endpoint: '',
    eventSourceFactory: class {},
    reload: () => {},
  });

  assert.equal(result, null);
});

test('connectLiveReload subscribes to an endpoint and reloads on updates', () => {
  const events = [];
  class FakeEventSource {
    constructor(url) {
      this.url = url;
      this.closed = false;
      events.push(this);
    }

    close() {
      this.closed = true;
    }
  }

  let reloaded = 0;
  const source = connectLiveReload({
    endpoint: '/events/lobby',
    eventSourceFactory: FakeEventSource,
    reload: () => {
      reloaded += 1;
    },
  });

  source.onerror();
  source.onmessage();

  assert.equal(events[0].url, '/events/lobby');
  assert.equal(events[0].closed, true);
  assert.equal(reloaded, 1);
});

test('bootLiveReload returns null when there is no endpoint to subscribe to', () => {
  const result = bootLiveReload({
    document: {
      body: {
        dataset: {},
      },
    },
    eventSourceFactory: class {},
    reload: () => {},
  });

  assert.equal(result, null);
});

test('bootLiveReload can use the browser location reload by default', () => {
  const originalLocation = globalThis.location;
  let reloads = 0;

  class FakeEventSource {
    constructor(url) {
      this.url = url;
    }
  }

  globalThis.location = {
    reload: () => {
      reloads += 1;
    },
  };

  try {
    const source = bootLiveReload({
      document: {
        body: {
          dataset: {
            liveReload: '/events/default',
          },
        },
      },
      eventSourceFactory: FakeEventSource,
    });

    source.onmessage();
  } finally {
    globalThis.location = originalLocation;
  }

  assert.equal(reloads, 1);
});

test('browser live reload auto-boots when the browser globals are present', async () => {
  const originalDocument = globalThis.document;
  const originalEventSource = globalThis.EventSource;
  const originalLocation = globalThis.location;
  const calls = [];

  class FakeEventSource {
    constructor(url) {
      calls.push(url);
    }
  }

  globalThis.document = {
    body: {
      dataset: {
        liveReload: '/events/room',
      },
    },
  };
  globalThis.EventSource = FakeEventSource;
  globalThis.location = {
    reload: () => {},
  };

  try {
    await import(`../src/client/browser.js?autoboot=${Date.now()}`);
  } finally {
    globalThis.document = originalDocument;
    globalThis.EventSource = originalEventSource;
    globalThis.location = originalLocation;
  }

  assert.deepEqual(calls, ['/events/room']);
});
