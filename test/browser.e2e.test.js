import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { createApp } from '../src/app.js';

async function startBrowserTestApp() {
  const config = {
    host: '127.0.0.1',
    port: 0,
    baseUrl: '',
    roomTtlMs: 60_000,
  };

  const words = {
    english: ['wagon', 'saloon'],
    dutch: ['fiets', 'kamer'],
  };
  const counters = {
    english: 0,
    dutch: 0,
  };

  const instance = createApp(config, {
    pickWord(language) {
      const list = words[language] || words.english;
      const value = list[counters[language] % list.length];
      counters[language] += 1;
      return value;
    },
  });

  await new Promise((resolve) => instance.server.listen(0, config.host, resolve));
  const address = instance.server.address();
  const url = `http://${config.host}:${address.port}`;
  instance.store.roomTtlMs = 60_000;

  return { ...instance, url };
}

test('browser flow: create room, join random, alternate turns, and synchronize guesses', async () => {
  const appInstance = await startBrowserTestApp();
  const browser = await chromium.launch();

  try {
    const hostContext = await browser.newContext();
    const guestContext = await browser.newContext();
    const hostPage = await hostContext.newPage();
    const guestPage = await guestContext.newPage();

    await hostPage.goto(appInstance.url, { waitUntil: 'networkidle' });
    await hostPage.locator('#lobby-name').fill('Jeroen');
    await hostPage.locator('#create-room-form button[type="submit"]').click();
    await hostPage.waitForURL(/\/room\//);
    await hostPage.waitForSelector('.player-pill');

    assert.match(hostPage.url(), /\/room\//);
    assert.equal(await hostPage.locator('.player-pill').count(), 1);

    await guestPage.goto(appInstance.url, { waitUntil: 'networkidle' });
    await guestPage.locator('#lobby-name').fill('Ada');
    await guestPage.locator('[data-random-join]').click();
    await guestPage.waitForURL(/\/room\//);
    await guestPage.waitForFunction(() => document.querySelectorAll('.player-pill').length === 2);
    await hostPage.waitForFunction(() => document.querySelectorAll('.player-pill').length === 2);

    assert.equal(await guestPage.locator('.player-pill').count(), 2);
    assert.equal(await hostPage.locator('.player-pill').count(), 2);

    await hostPage.waitForFunction(() => document.querySelector('.turn-banner')?.textContent?.includes('Your turn'));
    await guestPage.waitForFunction(() => document.querySelector('.turn-banner')?.textContent?.includes('Jeroen'));
    await hostPage.locator('[data-guess-letter="a"]').click();

    await hostPage.waitForFunction(() => document.querySelector('.status-row span:last-child')?.textContent?.includes('A'));
    await guestPage.waitForFunction(() => document.querySelector('.status-row span:last-child')?.textContent?.includes('A'));
    await guestPage.waitForFunction(() => document.querySelector('.turn-banner')?.textContent?.includes('Your turn'));
    await hostPage.waitForFunction(() => document.querySelector('.turn-banner')?.textContent?.includes('Ada'));

    assert.equal(await hostPage.locator('[data-guess-letter="g"]').isDisabled(), true);
    assert.equal(await guestPage.locator('[data-guess-letter="g"]').isDisabled(), false);

    await guestPage.locator('[data-guess-letter="g"]').click();
    await hostPage.waitForFunction(() => document.querySelector('.status-row span:last-child')?.textContent?.includes('G'));
    await guestPage.waitForFunction(() => document.querySelector('.status-row span:last-child')?.textContent?.includes('G'));

    const hostGuesses = await hostPage.locator('.status-row span').nth(1).textContent();
    const guestGuesses = await guestPage.locator('.status-row span').nth(1).textContent();

    assert.match(hostGuesses || '', /A/);
    assert.match(hostGuesses || '', /G/);
    assert.match(guestGuesses || '', /A/);
    assert.match(guestGuesses || '', /G/);

    await hostContext.close();
    await guestContext.close();
  } finally {
    await browser.close();
    await appInstance.close();
  }
});

test('browser flow: join listed room from the lobby board works', async () => {
  const appInstance = await startBrowserTestApp();
  const browser = await chromium.launch();

  try {
    const hostContext = await browser.newContext();
    const guestContext = await browser.newContext();
    const hostPage = await hostContext.newPage();
    const guestPage = await guestContext.newPage();

    await hostPage.goto(appInstance.url, { waitUntil: 'networkidle' });
    await hostPage.locator('#lobby-name').fill('Host');
    await hostPage.locator('#create-room-form select[name="visibility"]').selectOption('public');
    await hostPage.locator('#create-room-form button[type="submit"]').click();
    await hostPage.waitForURL(/\/room\//);

    await guestPage.goto(appInstance.url, { waitUntil: 'networkidle' });
    await guestPage.locator('#lobby-name').fill('Guest');
    await guestPage.waitForSelector('[data-join-room]');
    await guestPage.locator('[data-join-room]').first().click();
    await guestPage.waitForURL(/\/room\//);
    await guestPage.waitForFunction(() => document.querySelectorAll('.player-pill').length === 2);

    assert.equal(await guestPage.locator('.player-pill').count(), 2);

    await hostContext.close();
    await guestContext.close();
  } finally {
    await browser.close();
    await appInstance.close();
  }
});

test('browser flow: player can leave a table and return to the saloon', async () => {
  const appInstance = await startBrowserTestApp();
  const browser = await chromium.launch();

  try {
    const context = await browser.newContext();
    const page = await context.newPage();

    await page.goto(appInstance.url, { waitUntil: 'networkidle' });
    await page.locator('#lobby-name').fill('Jeroen');
    await page.locator('#create-room-form button[type="submit"]').click();
    await page.waitForURL(/\/room\//);

    await page.locator('[data-leave-table]').click();
    await page.waitForURL(appInstance.url + '/');
    await page.waitForSelector('#create-room-form');

    assert.equal(await page.locator('h2').first().textContent(), 'Open a new table');

    await context.close();
  } finally {
    await browser.close();
    await appInstance.close();
  }
});

