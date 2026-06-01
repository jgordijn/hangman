'use strict';

const express = require('express');
const path = require('path');
const http = require('http');

function createServerApp() {
  const app = express();
  app.use(express.static(path.join(__dirname, '..', 'public')));
  return app;
}

function startServer(port = 3000, host = '0.0.0.0') {
  return new Promise((resolve, reject) => {
    const app = createServerApp();
    const server = http.createServer(app);
    server.listen(port, host, () => {
      resolve(server);
    });
    server.on('error', (err) => {
      reject(err);
    });
  });
}

module.exports = {
  createServerApp,
  startServer
};
