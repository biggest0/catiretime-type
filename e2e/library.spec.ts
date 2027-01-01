import { expect, test, type Page } from '@playwright/test';

import { TYPING_QUERY } from '../src/constants/routes';
import en from '../src/i18n/en/common.json' with { type: 'json' };
import { clickNext, openAdvanced } from './support/home';
import { findTabKey } from './support/keyboard';
import {
	stubAnonymousVisitor,
	stubPassage,
	stubRandomPassages,
	stubWorkPassages,
	TEST_PASSAGES,
} from './support/stubApi';

// Prose and Poems on the typing page (plan 12.5c; owner: 1b, two kinds,
// "prose and poem are very different in terms of category"; 2a, Next the
// work's next passage, then a random one; 3a, the wording), a poem typed
// line by line (D10), first seen in a browser here.

const [FIRST, OTHER, SECOND, POEM] = TEST_PASSAGES;

/**
 * A poem's text as drawn: each line's end a space, the default since 12.9
 * (a ↵ with Enter chosen; Enter still typed there either way).
 */
const POEM_DRAWN = POEM.paragraphs.join('\n').replaceAll('\n', ' ');

/** A prose passage's text as drawn: a paragraph's end a space too. */
const drawnProse = (passage: (typeof TEST_PASSAGES)[number]) =>
	passage.paragraphs.join(' ');

/**
 * The typing page's address for a passage.
 *
 * @param kind - Prose or Poems.
 * @param id - The passage's id.
 * @returns E.g. `/?kind=poem&id=a1b2…`.
 */
const passageAddress = (kind: 'prose' | 'poem', id: string) =>
	`/?${TYPING_QUERY.KIND}=${kind}&${TYPING_QUERY.ID}=${id}`;

/**
 * The text drawn on the page, every character in order.
 *
 * @param page - The typing page.
 * @returns The text.
 */
function drawnText(page: Page): Promise<string> {
	return page
		.locator('main [data-index]')
		.evaluateAll((chars) => chars.map((char) => char.textContent).join(''));
}

/**
 * The credit line above the text: the one with a work's title in it.
 *
 * @param page - The typing page.
 * @returns Its locator.
 */
const creditLine = (page: Page) => page.locator('main p:has(cite)');

/**
 * Types a whole text in lenient mode (the default): any key moves on, one
 * per character drawn.
 *
 * @param page - The typing page.
 * @param drawn - The text as drawn.
 */
const typeAll = (page: Page, drawn: string) =>
	page.keyboard.type('x'.repeat(drawn.length));

test.beforeEach(async ({ page }) => {
	await stubAnonymousVisitor(page);
	await stubPassage(page);
	await stubRandomPassages(page);
	await stubWorkPassages(page);
});

test('choosing Poems types a random poem, line by line, its id written in, credited above it', async ({
	page,
}) => {
	await page.setViewportSize({ width: 1280, height: 800 });
	await page.goto('/');
	await expect(page.getByRole('textbox')).toBeAttached();

	await page.getByRole('combobox', { name: en.TYPING.KIND }).click();
	await page.getByRole('option', { name: en.TYPING.KIND_POEM }).click();

	await expect(page).toHaveURL(new RegExp(`\\?kind=poem&id=${POEM._id}$`));
	await expect.poll(() => drawnText(page)).toBe(POEM_DRAWN);
	await expect(creditLine(page)).toHaveText(
		'Jules Arden, “The Kettle”, Small Hours (1908)'
	);
	// no link out of the site (owner, 12.5a: 2c)
	await expect(creditLine(page).getByRole('link')).toHaveCount(0);

	// each line starts a line of its own; a stanza leaves a blank line
	const lineStarts = [0, 25, 42, 58].map((index) =>
		page.locator(`main [data-index="${index}"]`)
	);
	const tops = await Promise.all(
		lineStarts.map(async (char) => (await char.boundingBox())!.y)
	);
	const line = tops[1] - tops[0];
	expect(line).toBeGreaterThan(0);
	expect(tops[2] - tops[1]).toBeCloseTo(2 * line, 0);
	expect(tops[3] - tops[2]).toBeCloseTo(line, 0);
});

test("a line's end is typed with Enter", async ({ page }) => {
	await page.goto(passageAddress('poem', POEM._id));
	await expect.poll(() => drawnText(page)).toBe(POEM_DRAWN);

	await page.keyboard.type('The kettle sings at six,');
	await page.keyboard.press('Enter');

	// the ↵ typed right, and the caret on the next line's first letter
	await expect(page.locator('main [data-index="24"]')).toHaveClass(
		/text-typing-correct/
	);
	await expect(page.locator('main [data-index="25"]')).toHaveClass(
		/text-typing-pending/
	);
});

test("Next goes to the work's next passage, then to a random one after its last (owner, 12.5c: 2a)", async ({
	page,
}) => {
	await page.goto(passageAddress('prose', FIRST._id));
	await expect.poll(() => drawnText(page)).toBe(drawnProse(FIRST));

	await typeAll(page, drawnProse(FIRST));
	await clickNext(page);

	await expect(page).toHaveURL(new RegExp(`\\?kind=prose&id=${SECOND._id}$`));
	await expect.poll(() => drawnText(page)).toBe(drawnProse(SECOND));

	await typeAll(page, drawnProse(SECOND));
	await clickNext(page);

	// the work's last: a random one not shown yet, another work's (a random
	// one after the first would have been it too: the work's order matters)
	await expect(page).toHaveURL(new RegExp(`\\?kind=prose&id=${OTHER._id}$`));
	await expect.poll(() => drawnText(page)).toBe(drawnProse(OTHER));
});

for (const width of [320, 375]) {
	test(`the credit gives up the work's title first, the author and the passage's title whole, at ${width} px (12.5a's rule)`, async ({
		page,
	}) => {
		await page.setViewportSize({ width, height: 800 });
		await page.goto(passageAddress('prose', FIRST._id));
		await expect.poll(() => drawnText(page)).toBe(drawnProse(FIRST));
		await page.evaluate(() => document.fonts.ready);

		// each part's text against its box: a box a fraction of a pixel short
		// draws "…" (seen in 12.5c's screenshots: "Mara Q… ,"), which
		// scrollWidth, a whole number, doesn't show
		const parts = await creditLine(page).evaluate((line) =>
			[...line.children].map((part) => {
				const text = document.createRange();
				text.selectNodeContents(part);
				return {
					part: part.textContent,
					cut:
						text.getBoundingClientRect().width >
						part.getBoundingClientRect().width + 0.01,
				};
			})
		);

		expect(parts).toEqual([
			{ part: 'Mara Quill', cut: false },
			{ part: ', ', cut: false },
			{ part: '“The First Morning”', cut: false },
			{ part: ', ', cut: false },
			{ part: 'Notes from the Third Floor', cut: true },
			{ part: ' (1911)', cut: false },
		]);
	});
}

/**
 * Chooses a length for quotes and passages in the settings, then closes
 * them.
 *
 * @param page - The typing page.
 * @param name - The length's name.
 */
async function chooseLength(page: Page, name: string) {
	await page.getByRole('button', { name: en.TYPING.SETTINGS }).click();
	// the lengths under Advanced settings (12.10)
	await openAdvanced(page);
	await page.getByRole('radio', { name }).click();
	await page.keyboard.press('Escape');
	await expect(page.getByRole('dialog')).toBeHidden();
}

test('a length chosen in the settings applies from the next text: the passage on screen stays (owner, 12.5d: 2b)', async ({
	page,
}) => {
	const random = await stubRandomPassages(page);
	await page.goto(passageAddress('prose', SECOND._id));
	await expect.poll(() => drawnText(page)).toBe(drawnProse(SECOND));

	await chooseLength(page, en.TYPING.LENGTH_SHORT);

	expect(await drawnText(page)).toBe(drawnProse(SECOND));
	await page.getByRole('link', { name: en.TYPING.NEW_TEXT }).click();

	await expect(page).toHaveURL(new RegExp(`\\?kind=prose&id=${FIRST._id}$`));
	await expect.poll(() => drawnText(page)).toBe(drawnProse(FIRST));
	expect(random().at(-1)!.searchParams.get('length')).toBe('short');
});

test('no poem of that length: says so, and Any Length brings one (owner, 12.5d: 3a)', async ({
	page,
}) => {
	await page.goto(passageAddress('poem', POEM._id));
	await expect.poll(() => drawnText(page)).toBe(POEM_DRAWN);
	await chooseLength(page, en.TYPING.LENGTH_LONG);

	await page.getByRole('link', { name: en.TYPING.NEW_TEXT }).click();

	await expect(page.getByRole('main')).toContainText(en.TYPING.NO_LENGTH_POEM);
	await page.getByRole('button', { name: en.TYPING.LENGTH_ANY_ACTION }).click();

	await expect.poll(() => drawnText(page)).toBe(POEM_DRAWN);
});

// the length in the toolbar (owner, 12.13: "If quotes, prose, poems are
// selected a selection of all, short, medium, long"; "A new text at once"):
// in the bar's row where it fits, opened in place where there's room (1280)
// or taking the row (375: the kind and the gear hidden while it's open);
// a length picked saves it and brings a random passage of it at once
for (const viewport of [
	{ width: 1280, height: 900 },
	{ width: 375, height: 667 },
]) {
	test(`the toolbar's Length brings a passage of the length picked at once, at ${viewport.width} px (owner, 12.13)`, async ({
		page,
	}) => {
		const tabKey = await findTabKey(page);
		const random = await stubRandomPassages(page);
		await page.setViewportSize(viewport);
		await page.goto(passageAddress('prose', SECOND._id));
		await expect.poll(() => drawnText(page)).toBe(drawnProse(SECOND));
		const length = page
			.locator('[data-page-bar]')
			.getByRole('group', { name: en.TYPING.SETTING_LENGTH });
		const toggle = length.getByRole('button').first();
		await expect(toggle).toHaveAccessibleName(
			`${en.TYPING.SETTING_LENGTH} ${en.TYPING.LENGTH_ANY}`
		);
		const kind = page.getByRole('combobox', { name: en.TYPING.KIND });
		const gear = page.getByRole('button', { name: en.TYPING.SETTINGS });
		const gearClosed = await gear.boundingBox();

		await toggle.focus();
		await page.keyboard.press('Enter');
		await expect(
			length.getByRole('button', { name: en.TYPING.LENGTH_ANY })
		).toBeFocused();
		if (viewport.width >= 1024) {
			// room beside the rest: the gear where it was, the box before it
			const open = await length.boundingBox();
			expect(await gear.boundingBox()).toEqual(gearClosed);
			expect(open!.x + open!.width).toBeLessThan(gearClosed!.x);
		} else {
			await expect(kind).toBeHidden();
			await expect(gear).toBeHidden();
		}
		await page.keyboard.press(tabKey);
		await page.keyboard.press('Enter');

		// saved, and a short passage at once (the one the address named was
		// medium): its id written in, the choice closed showing Short
		await expect(page).toHaveURL(new RegExp(`\\?kind=prose&id=${FIRST._id}$`));
		await expect.poll(() => drawnText(page)).toBe(drawnProse(FIRST));
		expect(random().at(-1)!.searchParams.get('length')).toBe('short');
		await expect(toggle).toHaveAccessibleName(
			`${en.TYPING.SETTING_LENGTH} ${en.TYPING.LENGTH_SHORT}`
		);
		await expect(toggle).toBeFocused();
		await expect(kind).toBeVisible();
		await expect(gear).toBeVisible();
		// Back returns to the passage the length replaced
		await page.goBack();
		await expect.poll(() => drawnText(page)).toBe(drawnProse(SECOND));
	});
}

test("the toolbar's Length with no poem of it: says so, and Any Length brings one, the choice showing Any (owner, 12.13)", async ({
	page,
}) => {
	await page.setViewportSize({ width: 1280, height: 900 });
	await page.goto(passageAddress('poem', POEM._id));
	await expect.poll(() => drawnText(page)).toBe(POEM_DRAWN);
	const length = page.getByRole('group', { name: en.TYPING.SETTING_LENGTH });

	await length.getByRole('button').first().click();
	await length.getByRole('button', { name: en.TYPING.LENGTH_LONG }).click();

	await expect(page.getByRole('main')).toContainText(en.TYPING.NO_LENGTH_POEM);
	await page.getByRole('button', { name: en.TYPING.LENGTH_ANY_ACTION }).click();
	await expect.poll(() => drawnText(page)).toBe(POEM_DRAWN);
	await expect(length.getByRole('button').first()).toHaveAccessibleName(
		`${en.TYPING.SETTING_LENGTH} ${en.TYPING.LENGTH_ANY}`
	);
});

test('a search finds a matching prose passage, or says none matches', async ({
	page,
}) => {
	await page.goto('/?kind=prose&q=sunny');
	await expect.poll(() => drawnText(page)).toBe(drawnProse(SECOND));
	await expect(page).toHaveURL(
		new RegExp(`\\?kind=prose&id=${SECOND._id}&q=sunny$`)
	);

	await page.goto('/?kind=prose&q=zzzz');
	await expect(page.getByRole('main')).toContainText(
		en.TYPING.NO_MATCH_PROSE.replace('{{search}}', 'zzzz')
	);
});

test('a language switch keeps the poem, typed as it was (as a quote: 12.5b, 1a)', async ({
	page,
}) => {
	await page.setViewportSize({ width: 1280, height: 800 });
	await page.goto(passageAddress('poem', POEM._id));
	await expect.poll(() => drawnText(page)).toBe(POEM_DRAWN);
	await page.keyboard.type('The');

	await page.getByRole('button', { name: 'Language' }).click();
	await page.getByRole('menuitemradio', { name: /Français/ }).click();

	await expect(page).toHaveURL(new RegExp(`/fr/\\?kind=poem&id=${POEM._id}$`));
	expect(await drawnText(page)).toBe(POEM_DRAWN);
	// the run goes on: what was typed is still typed
	await expect(page.locator('main [data-index="0"]')).not.toHaveClass(
		/text-typing-pending/
	);
});
