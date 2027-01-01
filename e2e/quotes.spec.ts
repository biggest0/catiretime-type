import { expect, test, type Page } from '@playwright/test';

import { APP_SETTING } from '../src/constants/keys';
import { TYPING_QUERY } from '../src/constants/routes';
import en from '../src/i18n/en/common.json' with { type: 'json' };
import fr from '../src/i18n/fr/common.json' with { type: 'json' };
import { clickNext } from './support/home';
import {
	stubAnonymousVisitor,
	stubQuote,
	stubRandomQuotes,
	TEST_QUOTES,
} from './support/stubApi';

// Quotes on the typing page (plan 12.5b; owner: 1a, the quote stays through
// a language switch; 2a, one quote a run; the kind's description in the
// owner's words), and their credit (12.5a: author first, no link), first
// seen in a browser here.

const [FIRST, LONG, FRENCH] = TEST_QUOTES;

/**
 * The typing page's address for a quote.
 *
 * @param id - The quote's id.
 * @returns E.g. `/?kind=quote&id=a1b2…`.
 */
const quoteAddress = (id: string) =>
	`/?${TYPING_QUERY.KIND}=quote&${TYPING_QUERY.ID}=${id}`;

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

test.beforeEach(async ({ page }) => {
	await stubAnonymousVisitor(page);
	await stubQuote(page);
	await stubRandomQuotes(page);
});

// the toolbar's Length where its line is narrower than it, open (12.13b:
// French at 320 px, 333 to 360 px of box on a 288 px line): it wraps in its
// box, the page never scrolling sideways (it did by 29 and 56 px, measured)
for (const style of ['classic', 'modern']) {
	test(`the Length choice open on a 320 px French page wraps, never scrolling sideways, in ${style} (12.13b)`, async ({
		page,
	}) => {
		await page.addInitScript(
			([key, visualStyle]) =>
				localStorage.setItem(key, JSON.stringify({ visualStyle })),
			[APP_SETTING, style]
		);
		await page.setViewportSize({ width: 320, height: 640 });
		await page.goto('/fr/?kind=quote');
		await expect.poll(() => drawnText(page)).toBe(FRENCH.text);
		const length = page.getByRole('group', { name: fr.TYPING.SETTING_LENGTH });

		await length.getByRole('button').first().click();

		await expect(
			length.getByRole('button', {
				name: fr.TYPING.LENGTH_LONG,
				exact: true,
			})
		).toBeVisible();
		const box = await length.boundingBox();
		expect(box!.x + box!.width).toBeLessThanOrEqual(320 - 16);
		expect(
			await page.evaluate(
				() => document.documentElement.scrollWidth - window.innerWidth
			)
		).toBe(0);
	});
}

test('choosing Quotes types a random quote, its id written in, credited above the text', async ({
	page,
}) => {
	await page.setViewportSize({ width: 1280, height: 800 });
	await page.goto('/');
	await expect(page.getByRole('textbox')).toBeAttached();

	await page.getByRole('combobox', { name: en.TYPING.KIND }).click();
	await page.getByRole('option', { name: en.TYPING.KIND_QUOTE }).click();

	await expect(page).toHaveURL(new RegExp(`\\?kind=quote&id=${FIRST._id}$`));
	await expect.poll(() => drawnText(page)).toBe(FIRST.text);
	await expect(creditLine(page)).toHaveText(
		'Mara Quill, Notes from the Third Floor (1911)'
	);
	// no link out of the site (owner, 12.5a: 2c)
	await expect(creditLine(page).getByRole('link')).toHaveCount(0);
});

test('Next brings another random quote, not one shown in this tab', async ({
	page,
}) => {
	await page.goto(quoteAddress(FIRST._id));
	await expect.poll(() => drawnText(page)).toBe(FIRST.text);

	// lenient (the default): any key moves on, one per character drawn
	await page.keyboard.type('x'.repeat(FIRST.text.length));
	await clickNext(page);

	await expect(page).toHaveURL(new RegExp(`\\?kind=quote&id=${LONG._id}$`));
	await expect.poll(() => drawnText(page)).toBe(LONG.text);
});

test('a search finds a matching quote, or says none matches', async ({
	page,
}) => {
	await page.goto('/?kind=quote&q=kettle');
	await expect.poll(() => drawnText(page)).toBe(LONG.text);
	await expect(page).toHaveURL(
		new RegExp(`\\?kind=quote&id=${LONG._id}&q=kettle$`)
	);

	await page.goto('/?kind=quote&q=zzzz');
	await expect(page.getByRole('main')).toContainText(
		en.TYPING.NO_MATCH_QUOTE.replace('{{search}}', 'zzzz')
	);
});

test('a language switch keeps the quote, typed as it was (owner, 12.5b: 1a)', async ({
	page,
}) => {
	await page.setViewportSize({ width: 1280, height: 800 });
	await page.goto(quoteAddress(FIRST._id));
	await expect.poll(() => drawnText(page)).toBe(FIRST.text);
	await page.keyboard.type('The');

	await page.getByRole('button', { name: 'Language' }).click();
	await page.getByRole('menuitemradio', { name: /Français/ }).click();

	await expect(page).toHaveURL(
		new RegExp(`/fr/\\?kind=quote&id=${FIRST._id}$`)
	);
	expect(await drawnText(page)).toBe(FIRST.text);
	// the run goes on: what was typed is still typed
	await expect(page.locator('main [data-index="0"]')).not.toHaveClass(
		/text-typing-pending/
	);
});

test("a French quote's address on the English page types it as it is", async ({
	page,
}) => {
	await page.goto(quoteAddress(FRENCH._id));

	await expect.poll(() => drawnText(page)).toBe(FRENCH.text);
});

for (const width of [320, 1280]) {
	test(`the credit keeps to one line at ${width} px, the work's title cut first (owner, 12.5a)`, async ({
		page,
	}) => {
		await page.setViewportSize({ width, height: 800 });
		await page.goto(quoteAddress(LONG._id));
		await expect.poll(() => drawnText(page)).toBe(LONG.text);
		await page.evaluate(() => document.fonts.ready);

		const line = creditLine(page);
		const layout = await line.evaluate((p) => {
			const cite = p.querySelector('cite')!;
			const year = [...p.children].at(-1)!;
			return {
				height: p.getBoundingClientRect().height,
				lineHeight: parseFloat(getComputedStyle(p).lineHeight),
				workCut: cite.scrollWidth > cite.clientWidth,
				workWidth: cite.getBoundingClientRect().width,
				fontSize: parseFloat(getComputedStyle(p).fontSize),
				yearRight: year.getBoundingClientRect().right,
				lineRight: p.getBoundingClientRect().right,
				year: year.textContent,
			};
		});

		expect(layout.height).toBeLessThanOrEqual(layout.lineHeight + 1);
		// the year is never cut, and stays inside the line
		expect(layout.year).toBe(' (1904)');
		expect(layout.yearRight).toBeLessThanOrEqual(layout.lineRight + 0.5);
		// on a phone the work's title gives way; on a desktop it all fits
		expect(layout.workCut).toBe(width === 320);
		// cut, it still shows a letter and "…", never nothing between two
		// commas (seen in 12.5b's screenshots at 375 px: ", ,")
		expect(layout.workWidth).toBeGreaterThanOrEqual(layout.fontSize);
	});
}
