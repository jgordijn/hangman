const { describe, it } = require('node:test');
const assert = require('node:assert');

delete require.cache[require.resolve('../src/config')];
const { config, getBaseUrl } = require('../src/config');

describe('config', () => {
  it('has default values', () => {
    assert.strictEqual(config.host, '0.0.0.0');
    assert.strictEqual(config.port, 3000);
    assert.strictEqual(config.baseUrl, null);
  });

  it('getBaseUrl returns localhost when baseUrl is null', () => {
    assert.strictEqual(getBaseUrl(), 'http://localhost:3000');
  });
});
