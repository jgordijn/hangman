'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { spawn } = require('child_process');
const path = require('path');

const { run } = require('../src/index.js');

test('index.js run() starts server on dynamic port', async (t) => {
  // Set PORT to 0 for a dynamic port
  const originalPort = process.env.PORT;
  process.env.PORT = '0';
  
  // Intercept console.log to suppress logs during test or check them
  const originalLog = console.log;
  let loggedOutput = '';
  console.log = (msg) => {
    loggedOutput += msg;
  };

  try {
    const server = await run();
    assert.match(loggedOutput, /Server running at http:\/\//);
    
    // Close the server
    await new Promise((resolve) => server.close(resolve));
  } finally {
    // Restore original functions and environment
    console.log = originalLog;
    process.env.PORT = originalPort;
  }
});

test('index.js run() handles server start error', async (t) => {
  const { startServer } = require('../src/server.js');
  
  // Start first server on dynamic port to occupy that port
  const server1 = await startServer(0);
  const occupiedPort = server1.address().port;

  const originalPort = process.env.PORT;
  process.env.PORT = String(occupiedPort);

  const originalError = console.error;
  let errorOutput = '';
  console.error = (msg, err) => {
    errorOutput += msg;
  };

  // Prevent process.exit from terminating the test runner
  const originalExit = process.exit;
  let exitCode = null;
  process.exit = (code) => {
    exitCode = code;
  };

  try {
    await run();
    assert.strictEqual(exitCode, 1);
    assert.match(errorOutput, /Failed to start server/);
  } finally {
    // Clean up
    console.error = originalError;
    process.exit = originalExit;
    process.env.PORT = originalPort;
    await new Promise((resolve) => server1.close(resolve));
  }
});


test('index.js spawns successfully as a separate process', async (t) => {
  const indexPath = path.join(__dirname, '..', 'src', 'index.js');
  
  const child = spawn('node', [indexPath], {
    env: {
      ...process.env,
      PORT: '49999',
      HOST: '127.0.0.1'
    }
  });

  await new Promise((resolve, reject) => {
    let stdoutData = '';
    const timeout = setTimeout(() => {
      child.kill();
      reject(new Error(`Timeout waiting for server to start. Output so far: ${stdoutData}`));
    }, 5000);

    child.stdout.on('data', (data) => {
      stdoutData += data.toString();
      if (stdoutData.includes('Server running at http://127.0.0.1:49999')) {
        clearTimeout(timeout);
        child.kill();
        resolve();
      }
    });

    child.on('error', (err) => {
      clearTimeout(timeout);
      reject(err);
    });

    child.on('exit', (code) => {
      clearTimeout(timeout);
      if (code !== null && code !== 0 && !stdoutData.includes('Server running')) {
        reject(new Error(`Process exited with code ${code}. Output: ${stdoutData}`));
      }
    });
  });
});
