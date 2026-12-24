import { expect, test, type Page } from '@playwright/test';

import en from '../src/i18n/en/common.json' with { type: 'json' };
import { stubAnonymousVisitor } from './support/stubApi';

// A whole run on the home page (plan 9.3k, 9.3l, 9.6): the sample typed to
// its end in the browser's own keyboard events, its results and their
// chart, then Restart.

test.beforeEach(async ({ page }) => {
	await stubAnonymousVisitor(page);
});

/** The mark the surface draws where Enter is typed. */
const BREAK_MARK = '\u21b5';

/**
 * Reads the text to type off the page (every drawn character in order), so
 * the sample can change without this test: `sampleText.ts` imports with
 * `@/`, which the e2e type check can't resolve.
 *
 * @param page - The home page.
 * @returns The text, one string per line (split where Enter is typed).
 */
async function textToType(page: Page): Promise<string[]> {
	const drawn = await page
		.locator('main [data-index]')
		.evaluateAll((chars) => chars.map((char) => char.textContent).join(''));
	// a key types each character: the plain apostrophe counts for a curly
	// one in relaxed typography (the default), a plain space for a no-break
	return drawn
		.replaceAll('\u2019', "'")
		.replaceAll('\u00a0', ' ')
		.split(BREAK_MARK);
}

/**
 * The visitor's text colour in forced colours, as the browser computes it.
 *
 * @param page - The page, in forced colours.
 * @returns The colour (`rgb(…)`).
 */
async function canvasText(page: Page): Promise<string> {
	return page.evaluate(() => {
		const probe = document.createElement('span');
		probe.style.color = 'CanvasText';
		document.body.append(probe);
		const colour = getComputedStyle(probe).color;
		probe.remove();
		return colour;
	});
}

test('a whole run: the sample typed to its end, its results, then Restart', async ({
	page,
}) => {
	await page.goto('/');
	await expect(page.locator('main [data-index]').first()).toBeVisible();
	const lines = await textToType(page);

	// a key every 10 ms: the run lasts over a second, so it's measured
	for (const [i, line] of lines.entries()) {
		if (i > 0) await page.keyboard.press('Enter');
		await page.keyboard.type(line, { delay: 10 });
	}

	const results = page.getByRole('region', { name: en.TYPING.RESULTS });
	await expect(results).toBeVisible();
	await expect(
		results.getByText(en.TYPING.RESULT_ACCURACY).locator('xpath=..')
	).toContainText('100%');
	await expect(page.locator('main [data-index]')).toHaveCount(0);

	// the chart (9.3l): both lines, and in forced colours both in the
	// visitor's text colour (they're left as written otherwise, measured)
	const chart = results.getByRole('img', { name: en.TYPING.CHART_LABEL });
	await expect(chart).toBeVisible();
	// one image: its SVGs (the plot, the legend's samples) are hidden
	await expect(results.getByRole('img')).toHaveCount(1);
	const chartLines = chart.locator('polyline');
	await expect(chartLines).toHaveCount(2);
	await page.emulateMedia({ forcedColors: 'active' });
	const textColour = await canvasText(page);
	for (const line of await chartLines.all()) {
		await expect(line).toHaveCSS('stroke', textColour);
	}
	await page.emulateMedia({ forcedColors: 'none' });

	await page.getByRole('button', { name: en.TYPING.RESTART }).click();

	await expect(results).toBeHidden();
	await expect(page.locator('main [data-index]').first()).toHaveClass(
		/text-typing-pending/
	);
});
