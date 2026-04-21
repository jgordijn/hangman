import { expect, test } from '@playwright/test';

/**
 * Smoke test against `vite dev`: opening a table must actually reach the
 * waiting-room screen. If the dev WebSocket handler is not wired up, the
 * `create-room` frame is queued forever and the UI is stuck on the
 * lobby — this test fails in that case.
 */
test('vite dev wires up the /ws endpoint so tables can be opened', async ({ browser }) => {
	const ctx = await browser.newContext();
	const page = await ctx.newPage();
	await page.goto('/');
	await expect(page.getByRole('heading', { name: 'Welcome to the Hangman Saloon' })).toBeVisible();

	const form = page.getByTestId('create-room-form');
	await form.getByLabel('Your name').fill('Joe');
	await form.getByRole('button', { name: 'Open the table' }).click();

	await expect(page.getByTestId('waiting-room')).toBeVisible({ timeout: 5_000 });

	await ctx.close();
});
