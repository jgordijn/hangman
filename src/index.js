'use strict';

const { startServer } = require('./server.js');

function run() {
  // Reload config to pick up any runtime environment overrides (e.g. in tests)
  delete require.cache[require.resolve('./config.js')];
  const config = require('./config.js');
  const HOST = config.HOST;
  const PORT = config.PORT;

  return startServer(PORT, HOST)
    .then((server) => {
      const addr = server.address();
      console.log(`Server running at http://${addr.address}:${addr.port}`);
      return server;
    })
    .catch((err) => {
      console.error('Failed to start server:', err);
      process.exit(1);
    });
}

if (require.main === module) {
  run();
}

module.exports = { run };
