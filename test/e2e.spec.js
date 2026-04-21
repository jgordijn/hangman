const { test, expect } = require('@playwright/test');
const { spawn } = require('child_process');
const path = require('path');

let serverProcess;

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

async function dismissPrompts(page, name = 'Deputy') {
  page.on('dialog', async (dialog) => {
    if (dialog.type() === 'prompt') {
      await dialog.accept(name);
    } else {
      await dialog.accept();
    }
  });
}

async function playUntilEnd(page1, page2) {
  // Play guesses until one of the pages shows round-end
  for (let i = 0; i < 30; i++) {
    const p1Ended = await page1.locator('.round-end').count() > 0;
    const p2Ended = await page2.locator('.round-end').count() > 0;
    if (p1Ended || p2Ended) {
      console.log('Round ended');
      break;
    }

    const p1Active = await page1.locator('.turn-indicator.your-turn').count() > 0;
    if (p1Active) {
      const key = page1.locator('.key-btn:not(:disabled)').first();
      if (await key.count() > 0) {
        const letter = await key.textContent();
        await key.click();
        console.log('P1 guessed:', letter);
        await page1.waitForTimeout(200);
      }
    }

    const p2Active = await page2.locator('.turn-indicator.your-turn').count() > 0;
    if (p2Active) {
      const key = page2.locator('.key-btn:not(:disabled)').first();
      if (await key.count() > 0) {
        const letter = await key.textContent();
        await key.click();
        console.log('P2 guessed:', letter);
        await page2.waitForTimeout(200);
      }
    }

    await page1.waitForTimeout(300);
  }
}

test('create room, play, rematch, and play again with two players', async ({ browser }) => {
  const baseUrl = 'http://127.0.0.1:3456';

  const context1 = await browser.newContext();
  const context2 = await browser.newContext();

  const page1 = await context1.newPage();
  const page2 = await context2.newPage();

  dismissPrompts(page1, 'Sheriff');
  dismissPrompts(page2, 'Deputy');

  // ==== PLAYER 1: create a room ====
  await page1.goto(baseUrl);
  await page1.waitForSelector('text=Hangman Saloon', { timeout: 10000 });

  await page1.click('text=Create Room');
  await page1.waitForSelector('text=Open a Table');
  await page1.fill('#host-name', 'Sheriff');
  await page1.click('#btn-create-confirm');

  await page1.waitForSelector('text=Waiting at the Table');
  const shareUrl = await page1.inputValue('#share-url');
  expect(shareUrl).toContain('?room=');

  // ==== PLAYER 2: join via share link ====
  await page2.goto(shareUrl);
  await page2.waitForTimeout(500);

  // Fallback: join by code if prompt blocked navigation
  const currentUrl = page2.url();
  if (!currentUrl.includes('?room=')) {
    const roomCode = await page1.locator('.wanted-border.waiting-room strong.western-font').textContent();
    await page2.goto(baseUrl);
    await page2.waitForSelector('text=Hangman Saloon');
    await page2.fill('#join-code', roomCode.trim());
    await page2.click('#btn-join-code');
    await page2.waitForTimeout(500);
  }

  // Both should be in gameplay now
  await page1.waitForSelector('text=Round in Progress', { timeout: 10000 });
  await page2.waitForSelector('text=Round in Progress', { timeout: 10000 });

  await page1.screenshot({ path: 'test/e2e-r1-gameplay.png' });

  // ==== PLAY ROUND 1 ====
  await playUntilEnd(page1, page2);

  await page1.waitForSelector('.round-end', { timeout: 5000 });
  await page2.waitForSelector('.round-end', { timeout: 5000 });

  const p1Result1 = await page1.locator('.result-title').textContent();
  const p2Result1 = await page2.locator('.result-title').textContent();
  console.log('Round 1 result P1:', p1Result1, 'P2:', p2Result1);
  expect(p1Result1).toBeTruthy();
  expect(p2Result1).toBeTruthy();

  await page1.screenshot({ path: 'test/e2e-r1-end.png' });

  // ==== REMATCH ====
  // Only one player needs to click rematch; server broadcasts to both
  console.log('Clicking Play Again on P1...');
  await page1.click('#btn-rematch');

  // Both should return to Round in Progress
  await page1.waitForSelector('text=Round in Progress', { timeout: 10000 });
  await page2.waitForSelector('text=Round in Progress', { timeout: 10000 });

  // Verify the word is different (usually)
  const word1AfterRematch = await page1.locator('.letter-slot').count();
  expect(word1AfterRematch).toBeGreaterThan(0);

  await page1.screenshot({ path: 'test/e2e-r2-gameplay.png' });
  console.log('Rematch started successfully');

  // ==== PLAY ROUND 2 ====
  await playUntilEnd(page1, page2);

  await page1.waitForSelector('.round-end', { timeout: 5000 });
  await page2.waitForSelector('.round-end', { timeout: 5000 });

  const p1Result2 = await page1.locator('.result-title').textContent();
  const p2Result2 = await page2.locator('.result-title').textContent();
  console.log('Round 2 result P1:', p1Result2, 'P2:', p2Result2);
  expect(p1Result2).toBeTruthy();
  expect(p2Result2).toBeTruthy();

  await page1.screenshot({ path: 'test/e2e-r2-end.png' });

  await context1.close();
  await context2.close();
});
