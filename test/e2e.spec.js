const { test, expect } = require('@playwright/test');
const { spawn } = require('child_process');
const path = require('path');

let serverProcess;

// Helper to start the server
async function startServer(port = 3456) {
  return new Promise((resolve, reject) => {
    const proc = spawn('node', ['server.js'], {
      cwd: path.dirname(__dirname),
      env: { ...process.env, PORT: String(port), HOST: '127.0.0.1' },
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    let output = '';
    proc.stdout.on('data', (d) => {
      output += d.toString();
      if (output.includes('Hangman server running')) {
        resolve(proc);
      }
    });

    proc.stderr.on('data', (d) => {
      output += d.toString();
    });

    setTimeout(() => {
      if (!output.includes('Hangman server running')) {
        reject(new Error('Server did not start in time. Output:\n' + output));
      }
    }, 10000);

    proc.on('error', reject);
  });
}

async function stopServer(proc) {
  proc.kill('SIGTERM');
  return new Promise((resolve) => {
    proc.on('close', resolve);
    setTimeout(() => {
      proc.kill('SIGKILL');
      resolve();
    }, 2000);
  });
}

test.beforeAll(async () => {
  serverProcess = await startServer(3456);
});

test.afterAll(async () => {
  if (serverProcess) await stopServer(serverProcess);
});

test('create room and play a game with two players', async ({ browser }) => {
  const baseUrl = 'http://127.0.0.1:3456';

  // Create two isolated browser contexts
  const context1 = await browser.newContext();
  const context2 = await browser.newContext();

  const page1 = await context1.newPage();
  const page2 = await context2.newPage();

  // ==== PLAYER 1: Open lobby and create a room ====
  await page1.goto(baseUrl);
  await page1.waitForSelector('text=Hangman Saloon', { timeout: 10000 });
  await page1.screenshot({ path: 'test/e2e-01-lobby-p1.png' });

  // Click "Create Room"
  await page1.click('text=Create Room');
  await page1.waitForSelector('text=Open a Table', { timeout: 5000 });
  await page1.screenshot({ path: 'test/e2e-02-create-form.png' });

  // Fill host name
  await page1.fill('#host-name', 'Sheriff');
  // Click Open Table
  await page1.click('#btn-create-confirm');

  // Should be in waiting room
  await page1.waitForSelector('text=Waiting at the Table', { timeout: 5000 });
  await page1.screenshot({ path: 'test/e2e-03-waiting-p1.png' });

  // Get the share link
  const shareUrl = await page1.inputValue('#share-url');
  console.log('Share URL:', shareUrl);
  expect(shareUrl).toContain('?room=');

  // ==== PLAYER 2: Join via the share link ====
  await page2.goto(shareUrl);
  // Should prompt for name (alert) - dismiss it
  page2.on('dialog', async (dialog) => {
    if (dialog.type() === 'prompt') {
      await dialog.accept('Deputy');
    } else {
      await dialog.accept();
    }
  });

  // Wait a moment for the prompt and page load
  await page2.waitForTimeout(1000);

  // If page2 is still at lobby (prompt blocked navigation), click join by code
  const currentUrl = page2.url();
  if (!currentUrl.includes('?room=')) {
    // The prompt might have blocked - let's try joining by code instead
    const roomCode = await page1.locator('.wanted-border.waiting-room strong.western-font').textContent();
    await page2.goto(baseUrl);
    await page2.waitForSelector('text=Hangman Saloon');
    await page2.fill('#join-code', roomCode.trim());
    await page2.click('#btn-join-code');
    page2.on('dialog', async (dialog) => {
      if (dialog.type() === 'prompt') await dialog.accept('Deputy');
      else await dialog.accept();
    });
    await page2.waitForTimeout(1000);
  }

  // Wait for both players to be in gameplay
  await page1.waitForSelector('text=Round in Progress', { timeout: 10000 });
  await page2.waitForSelector('text=Round in Progress', { timeout: 10000 });

  await page1.screenshot({ path: 'test/e2e-04-gameplay-p1.png' });
  await page2.screenshot({ path: 'test/e2e-05-gameplay-p2.png' });

  // ==== PLAY THE GAME ====
  // Player 1 should be able to guess (it's their turn first)
  const isP1Turn = await page1.locator('.turn-indicator.your-turn').count() > 0;
  const isP2Turn = await page2.locator('.turn-indicator.your-turn').count() > 0;

  console.log('P1 turn:', isP1Turn, 'P2 turn:', isP2Turn);

  // Play some guesses
  for (let i = 0; i < 10; i++) {
    const p1Active = await page1.locator('.turn-indicator.your-turn').count() > 0;
    if (p1Active) {
      // Find first enabled key button
      const key = await page1.locator('.key-btn:not(:disabled)').first();
      if (await key.count() > 0) {
        const letter = await key.textContent();
        await key.click();
        console.log('P1 guessed:', letter);
        await page1.waitForTimeout(300);
      }
    }

    const p2Active = await page2.locator('.turn-indicator.your-turn').count() > 0;
    if (p2Active) {
      const key = await page2.locator('.key-btn:not(:disabled)').first();
      if (await key.count() > 0) {
        const letter = await key.textContent();
        await key.click();
        console.log('P2 guessed:', letter);
        await page2.waitForTimeout(300);
      }
    }

    // Check if game ended
    const p1Ended = await page1.locator('.round-end').count() > 0;
    const p2Ended = await page2.locator('.round-end').count() > 0;
    if (p1Ended || p2Ended) {
      console.log('Game ended!');
      break;
    }

    await page1.waitForTimeout(500);
  }

  await page1.screenshot({ path: 'test/e2e-06-end-p1.png' });
  await page2.screenshot({ path: 'test/e2e-07-end-p2.png' });

  // Check that round end is shown
  const p1HasResult = await page1.locator('.result-title').count() > 0;
  const p2HasResult = await page2.locator('.result-title').count() > 0;
  console.log('P1 has result:', p1HasResult, 'P2 has result:', p2HasResult);

  await context1.close();
  await context2.close();
});
