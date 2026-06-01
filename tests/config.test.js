'use strict';

const test = require('node:test');
const assert = require('node:assert');

test('Configuration uses env variables', (t) => {
  // We want to verify configuration loading. Let's design a config module or helper.
  // We will write the config module in src/config.js.
  // But let's write the test first!
  
  // Save original environment
  const originalEnv = { ...process.env };
  
  t.afterEach(() => {
    // Restore environment after each subtest
    process.env = { ...originalEnv };
    // Clear required modules from cache to ensure clean reload of config
    delete require.cache[require.resolve('../src/config.js')];
  });

  t.test('default values when no env variables are set', () => {
    delete process.env.PORT;
    delete process.env.HOST;
    delete process.env.BASE_URL;
    
    const config = require('../src/config.js');
    assert.strictEqual(config.PORT, 3000);
    assert.strictEqual(config.HOST, '0.0.0.0');
    assert.strictEqual(config.BASE_URL, 'http://localhost:3000');
  });

  t.test('custom values when env variables are set', () => {
    process.env.PORT = '4000';
    process.env.HOST = '127.0.0.1';
    process.env.BASE_URL = 'https://my-game.com';
    
    const config = require('../src/config.js');
    assert.strictEqual(config.PORT, 4000);
    assert.strictEqual(config.HOST, '127.0.0.1');
    assert.strictEqual(config.BASE_URL, 'https://my-game.com');
  });
});
