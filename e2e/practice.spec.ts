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

/**
 * Picks a length in one of Practice's groups in the toolbar: opened, then
 * the length.
 *
 * @param page - The typing page.
 * @param group - The group's name: Words or Seconds.
 * @param length - The length, as its button reads: `'25'`.
 */
async function pickLength(page: Page, group: string, length: string) {
	const choice = page.getByRole('group', { name: group });
	await choice.getByRole('button').first().click();
	await choice.getByRole('button', { name: length, exact: true }).click();
}

// Practice's Words and Seconds (owner, 12.13e: "if user selects lets say 25
// words we only show the first 25 words ... And the time would just type 1
// practice, then if one is finished and time is still not up we can type
// another and so on"): in the toolbar, one line, the next texts after it
test("Practice's Words 25: the text's first 25 words, one line, counted under it, typed to the results (owner, 12.13e)", async ({
	page,
}) => {
	await page.setViewportSize({ width: 1280, height: 900 });
	await page.goto('/?kind=practice&id=7');
	await expect.poll(() => drawnText(page)).not.toBe('');
	const bar = page.getByRole('banner').locator('[data-page-bar]');
	await expect(
		bar.getByRole('group', { name: en.TYPING.WORDS_CHOICE })
	).toBeVisible();

	await pickLength(page, en.TYPING.WORDS_CHOICE, '25');

	await expect(page).toHaveURL(/\?kind=practice&id=7&words=25$/);
	await expect(
		page.getByText(en.TYPING.WORDS_other.replace('{{count, number}}', '25'))
	).toBeVisible();
	await expect(page.locator('main [data-index] + br')).toHaveCount(0);
	const drawn = await drawnText(page);
	await page.keyboard.type(drawn);
	await expect(
		page.getByRole('region', { name: en.TYPING.RESULTS })
	).toBeVisible();
	// Next: another text, the same 25 words
	await clickNext(page);
	await expect(page).toHaveURL(/\?kind=practice&id=\d+&words=25$/);
});

test("Practice's Seconds 15: the whole time until the first key, the texts growing as they're typed, the run ending by itself (owner, 12.13e)", async ({
	page,
}) => {
	// a real 15 seconds, as a drill's timed test: the keys' times and the
	// page's clock are one clock
	test.setTimeout(60_000);
	await page.setViewportSize({ width: 1280, height: 900 });
	await page.goto('/?kind=practice&id=7');
	await expect.poll(() => drawnText(page)).not.toBe('');

	await pickLength(page, en.TYPING.SECONDS, '15');

	await expect(page).toHaveURL(/\?kind=practice&id=7&time=15$/);
	const countdown = page.getByText(en.TYPING.TIME_LEFT).locator('..');
	await expect(countdown).toHaveText(`${en.TYPING.TIME_LEFT} 0:15`);
	const start = await drawnText(page);
	// typed past what's ahead: it grows with the next texts
	await page.keyboard.type('x'.repeat(start.length - 700));
	await expect
		.poll(async () => (await drawnText(page)).length)
		.toBeGreaterThan(start.length);
	await expect(
		page.getByRole('region', { name: en.TYPING.RESULTS })
	).toBeVisible({ timeout: 20_000 });
});

test("Practice's length on, pressed again, gives the whole text back", async ({
	page,
}) => {
	await page.goto('/?kind=practice&id=7&words=25');
	await expect.poll(() => drawnText(page)).not.toBe('');

	await pickLength(page, en.TYPING.WORDS_CHOICE, '25');

	await expect(page).toHaveURL(/\?kind=practice&id=7$/);
	await expect(page.locator('main [data-index] + br').first()).toBeAttached();
});

// the last choice remembered (owner, 12.13f: "Remember it, as Drills"): a
// reload of the home page opens a Practice text as that test
test("Practice's last choice opens the home page the next time (owner, 12.13f)", async ({
	page,
}) => {
	await page.goto('/?kind=practice&id=7');
	await expect.poll(() => drawnText(page)).not.toBe('');

	await pickLength(page, en.TYPING.SECONDS, '30');
	await expect(page).toHaveURL(/\?kind=practice&id=7&time=30$/);

	await page.goto('/');
	await expect(page).toHaveURL(/\?kind=practice&id=\d+&time=30$/);
	await expect(page.getByText(en.TYPING.TIME_LEFT).locator('..')).toHaveText(
		`${en.TYPING.TIME_LEFT} 0:30`
	);
});
