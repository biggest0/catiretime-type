import { expect, test, type Page } from '@playwright/test';

import en from '../src/i18n/en/common.json' with { type: 'json' };
import { stubAnonymousVisitor } from './support/stubApi';

// A whole run on the home page (plan 9.3k, 9.3l, 9.6): the sample typed to
// its end in the browser's own keyboard events, its results and their
// chart, then Restart. Then the settings' dialog (plan 10a).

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
 * A colour as the browser computes it, read off a probe: a token
 * (`var(--chart-main)`) or a system colour (`CanvasText`).
 *
 * @param page - The page.
 * @param value - Any CSS colour.
 * @returns The colour (`rgb(…)`).
 */
async function computedColour(page: Page, value: string): Promise<string> {
	return page.evaluate((colour) => {
		const probe = document.createElement('span');
		probe.style.color = colour;
		document.body.append(probe);
		const computed = getComputedStyle(probe).color;
		probe.remove();
		return computed;
	}, value);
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
	// the speed line and the bar in their own colours (9.4a: the green and
	// the deep amber), not the link amber they once shared
	await expect(chartLines.first()).toHaveCSS(
		'stroke',
		await computedColour(page, 'var(--chart-main)')
	);
	await expect(page.locator('[data-progress] > div')).toHaveCSS(
		'background-color',
		await computedColour(page, 'var(--typing-progress)')
	);
	await page.emulateMedia({ forcedColors: 'active' });
	const textColour = await computedColour(page, 'CanvasText');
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

test('the settings: opened from the gear, closed with Esc, the run kept', async ({
	page,
}) => {
	await page.goto('/');
	const chars = page.locator('main [data-index]');
	await expect(chars.first()).toBeVisible();
	const [firstLine] = await textToType(page);
	await page.keyboard.type(firstLine[0]);
	await expect(chars.nth(0)).toHaveClass(/text-typing-correct/);

	// the gear above the text (plan 10a) opens the settings
	await page.getByRole('button', { name: en.TYPING.SETTINGS }).click();
	const dialog = page.getByRole('dialog', { name: en.TYPING.SETTINGS });
	await expect(dialog).toBeVisible();
	await expect(
		dialog.getByRole('heading', { name: en.TYPING.SHORTCUTS })
	).toBeVisible();

	// a letter typed in the dialog stays out of the text
	await page.keyboard.type('z');
	await expect(chars.nth(1)).toHaveClass(/text-typing-pending/);

	// Esc closes the dialog only: the run goes on, and the next key types it
	await page.keyboard.press('Escape');
	await expect(dialog).toBeHidden();
	await expect(chars.nth(0)).toHaveClass(/text-typing-correct/);
	await page.keyboard.type(firstLine[1]);
	await expect(chars.nth(1)).toHaveClass(/text-typing-correct/);
});
