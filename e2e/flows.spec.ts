import { expect, test, type Browser, type Page } from '@playwright/test';

/**
 * End-to-end validation for task 6.3 (public rooms, private rooms,
 * random join, bilingual play, rematch). Each test drives two isolated
 * browser contexts so the WebSocket synchronisation between host and
 * guest is exercised against the real Bun server.
 */

async function goHome(browser: Browser) {
	const ctx = await browser.newContext();
	const page = await ctx.newPage();
	await page.goto('/');
	await expect(page.getByRole('heading', { name: 'Welcome to the Hangman Saloon' })).toBeVisible();
	return { ctx, page };
}

async function createRoom(
	page: Page,
	opts: { name: string; private?: boolean; dutch?: boolean } = { name: 'Joe' }
) {
	const form = page.getByTestId('create-room-form');
	await form.getByLabel('Your name').fill(opts.name);
	if (opts.private) await form.getByLabel('Private (link only)').check();
	if (opts.dutch) await form.getByLabel('Nederlands').check();
	await form.getByRole('button', { name: 'Open the table' }).click();
	await expect(page.getByTestId('waiting-room')).toBeVisible({ timeout: 5_000 });
}

test('public room appears in the lobby and gameplay is synchronised', async ({ browser }) => {
	const host = await goHome(browser);
	await createRoom(host.page, { name: 'Joe' });
	const shareLink = await host.page.locator('input[readonly]').inputValue();

	// A second browser sees the public room in the lobby and joins by link.
	const guest = await goHome(browser);
	await expect(guest.page.getByRole('heading', { name: /Table #/ })).toBeVisible({ timeout: 5_000 });
	await guest.page.goto(shareLink);
	await guest.page.getByTestId('room-join').getByLabel('Your name').fill('Averell');
	await guest.page.getByRole('button', { name: 'Take a seat' }).click();

	await expect(host.page.getByTestId('gameplay-board')).toBeVisible({ timeout: 5_000 });
	await expect(guest.page.getByTestId('gameplay-board')).toBeVisible({ timeout: 5_000 });

	await host.ctx.close();
	await guest.ctx.close();
});

test('private room stays out of the lobby but accepts direct-link joins', async ({ browser }) => {
	const host = await goHome(browser);
	await createRoom(host.page, { name: 'Joe', private: true });
	const shareLink = await host.page.locator('input[readonly]').inputValue();

	const other = await goHome(browser);
	await expect(other.page.getByText('No tables yet')).toBeVisible();

	await other.page.goto(shareLink);
	await other.page.getByTestId('room-join').getByLabel('Your name').fill('Averell');
	await other.page.getByRole('button', { name: 'Take a seat' }).click();
	await expect(other.page.getByTestId('gameplay-board')).toBeVisible({ timeout: 5_000 });

	await host.ctx.close();
	await other.ctx.close();
});

test('Join Random Room reports when no public rooms are available', async ({ browser }) => {
	const { ctx, page } = await goHome(browser);
	const form = page.locator('form', { hasText: 'Join a random public table' });
	await form.getByLabel('Your name').fill('Solo');
	await form.getByRole('button', { name: 'Join random' }).click();
	await expect(page.getByRole('alert')).toContainText(/No public rooms/i);
	await ctx.close();
});

test('Join Random Room places the player into an existing public table', async ({ browser }) => {
	const host = await goHome(browser);
	await createRoom(host.page, { name: 'Joe' });

	const guest = await goHome(browser);
	const form = guest.page.locator('form', { hasText: 'Join a random public table' });
	await form.getByLabel('Your name').fill('Averell');
	await form.getByRole('button', { name: 'Join random' }).click();

	await expect(host.page.getByTestId('gameplay-board')).toBeVisible({ timeout: 5_000 });
	await expect(guest.page.getByTestId('gameplay-board')).toBeVisible({ timeout: 5_000 });

	await host.ctx.close();
	await guest.ctx.close();
});

test('a Dutch room is labelled Nederlands in both waiting and gameplay', async ({ browser }) => {
	const host = await goHome(browser);
	await createRoom(host.page, { name: 'Joop', dutch: true });
	await expect(host.page.getByText(/Nederlands/)).toBeVisible();

	const shareLink = await host.page.locator('input[readonly]').inputValue();
	const guest = await goHome(browser);
	await guest.page.goto(shareLink);
	await guest.page.getByTestId('room-join').getByLabel('Your name').fill('Piet');
	await guest.page.getByRole('button', { name: 'Take a seat' }).click();
	await expect(guest.page.getByText(/Nederlands/)).toBeVisible({ timeout: 5_000 });

	await host.ctx.close();
	await guest.ctx.close();
});

test('rematch starts a new round in the same room', async ({ browser }) => {
	const host = await goHome(browser);
	await createRoom(host.page, { name: 'Joe' });
	const shareLink = await host.page.locator('input[readonly]').inputValue();

	const guest = await goHome(browser);
	await guest.page.goto(shareLink);
	await guest.page.getByTestId('room-join').getByLabel('Your name').fill('Averell');
	await guest.page.getByRole('button', { name: 'Take a seat' }).click();

	await expect(host.page.getByTestId('gameplay-board')).toBeVisible({ timeout: 5_000 });
	await expect(guest.page.getByTestId('gameplay-board')).toBeVisible({ timeout: 5_000 });

	// Alternate rare letters to accumulate misses regardless of the word.
	const letters = ['q', 'x', 'z', 'j', 'v', 'w', 'y', 'k'];
	for (let i = 0; i < letters.length; i++) {
		const active = i % 2 === 0 ? host.page : guest.page;
		const btn = active.getByRole('button', { name: `Guess ${letters[i]}` });
		if (await btn.isEnabled().catch(() => false)) {
			await btn.click();
		}
		// Bail out of the loop if a round-end has already appeared.
		if (await host.page.getByRole('button', { name: 'Rematch' }).isVisible().catch(() => false)) {
			break;
		}
	}

	const rematchButton = host.page.getByRole('button', { name: 'Rematch' });
	await expect(rematchButton).toBeVisible({ timeout: 10_000 });
	await rematchButton.click();
	await expect(host.page.getByRole('button', { name: 'Rematch' })).toBeHidden();

	await host.ctx.close();
	await guest.ctx.close();
});

test('leave-table returns to the saloon', async ({ browser }) => {
	const { ctx, page } = await goHome(browser);
	await createRoom(page, { name: 'Joe' });

	await page.getByRole('button', { name: 'Leave table' }).first().click();
	await page.waitForURL('**/', { timeout: 5_000 });
	// After returning to the saloon we should see the lobby content again.
	await expect(page).toHaveURL(/\/$/);
	await expect(page.getByTestId('create-room-form')).toBeVisible({ timeout: 10_000 });

	await ctx.close();
});
