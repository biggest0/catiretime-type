import { expect, test, type Page } from '@playwright/test';

import en from '../src/i18n/en/common.json' with { type: 'json' };
import { clickNext } from './support/home';
import { stubAnonymousVisitor } from './support/stubApi';

// The Practice texts (plan 11g; owner: built into the app, "incase server is
// ever down or user just wants instant type practice"): a bare address picks
// one this tab hasn't shown and writes its number into the address, so a
// reload, Back and a shared link keep the text; Next goes to another.

test.beforeEach(async ({ page }) => {
	await stubAnonymousVisitor(page);
});

/**
 * The text drawn on the page, every character in order.
 *
 * @param page - The typing page.
 * @returns The text.
 */
async function drawnText(page: Page): Promise<string> {
	return page
		.locator('main [data-index]')
		.evaluateAll((chars) => chars.map((char) => char.textContent).join(''));
}

/**
 * The Practice text's number in the address.
 *
 * @param page - The typing page.
 * @returns The number as written, or `null`.
 */
const practiceNumber = (page: Page) =>
	new URL(page.url()).searchParams.get('id');

test('a bare address picks a Practice text and writes its number in; a reload keeps it, asking no server', async ({
	page,
}) => {
	const asked: string[] = [];
	page.on('request', (request) => {
		if (request.url().includes('/api/')) asked.push(request.url());
	});

	await page.goto('/');

	await expect(page).toHaveURL(/\/\?kind=practice&id=\d+$/);
	const text = await drawnText(page);
	expect(text).not.toBe('');

	await page.reload();
	await expect(page.getByRole('textbox')).toBeAttached();
	await expect.poll(() => drawnText(page)).toBe(text);
	expect(asked).toEqual([]);
});

test('Next goes to one not seen yet, with its own address; Back returns', async ({
	page,
}) => {
	await page.goto('/');
	await expect(page).toHaveURL(/id=\d+$/);
	const first = practiceNumber(page);
	const firstText = await drawnText(page);

	// lenient (the default): any key moves the caret on, so one key per
	// character drawn finishes the text
	const characters = await page.locator('main [data-index]').count();
	await page.keyboard.type('x'.repeat(characters));
	await clickNext(page);

	// another number, written in, and its text drawn (wait for it: the page
	// draws a moment after the address changes)
	await expect(page).toHaveURL(/\/\?kind=practice&id=\d+$/);
	await expect.poll(() => practiceNumber(page)).not.toBe(first);
	await expect
		.poll(async () => {
			const text = await drawnText(page);
			return text !== '' && text !== firstText;
		})
		.toBe(true);

	await page.goBack();
	await expect.poll(() => practiceNumber(page)).toBe(first);
	await expect.poll(() => drawnText(page)).toBe(firstText);
});

test('a Practice search types a text holding it, focus in the text; none matching says so (plan 11g-3b)', async ({
	page,
}) => {
	await page.goto('/?kind=practice&id=1');
	await expect(page.locator('main [data-index]').first()).toBeVisible();

	const field = page.getByRole('searchbox', {
		name: en.TYPING.SEARCH_PRACTICE,
	});
	// letter case ignored (owner, 11g-3: 4a)
	await field.fill('UMBRELLA');
	await field.press('Enter');

	await expect(page).toHaveURL(/[?&]kind=practice&id=\d+&q=UMBRELLA$/);
	const drawn = await page
		.locator('main [data-index]')
		.evaluateAll((chars) => chars.map((char) => char.textContent).join(''));
	expect(drawn.toLowerCase()).toContain('umbrella');
	await expect(page.getByRole('textbox')).toBeFocused();

	await field.fill('zzzz');
	await field.press('Enter');
	await expect(
		page.getByRole('status').filter({
			hasText: en.TYPING.NO_MATCH_PRACTICE.replace('{{search}}', 'zzzz'),
		})
	).toBeVisible();
	await expect(field).toBeFocused();
});
