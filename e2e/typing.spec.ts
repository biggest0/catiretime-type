import { expect, test, type Locator, type Page } from '@playwright/test';

import { APP_SETTING } from '../src/constants/keys';
import en from '../src/i18n/en/common.json' with { type: 'json' };
import fr from '../src/i18n/fr/common.json' with { type: 'json' };
import { openAdvanced } from './support/home';
import { findTabKey } from './support/keyboard';
import { spaceBetween } from './support/layout';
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
 * the text can change without this test: `practiceTexts.ts` (the Practice
 * texts, since 11g) imports with `@/`, which the e2e type check can't
 * resolve.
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

	// the bar in its own colour (9.4a: the deep amber, not the link amber it
	// once shared), read before the first key: it's gone once finished
	// (12.5j-5), and a line's end a space since 12.9 makes the text one line
	await expect(page.locator('[data-progress] > div')).toHaveCSS(
		'background-color',
		await computedColour(page, 'var(--typing-progress)')
	);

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
	// the speed line in its own colour (9.4a: the green), not the link
	// amber it once shared
	await expect(chartLines.first()).toHaveCSS(
		'stroke',
		await computedColour(page, 'var(--chart-main)')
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
	// the shortcuts under Advanced settings (12.10)
	await openAdvanced(page);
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

// the general three first, the rest behind "Advanced settings" (owner,
// 12.10: "very big and daunting ... this should also reduce the initial
// height"): closed, the panel fits the window at 1280 and on a phone
for (const viewport of [
	{ width: 1280, height: 900 },
	{ width: 375, height: 667 },
]) {
	test(`the settings open short, the general three then Advanced settings, at ${viewport.width} px (owner, 12.10)`, async ({
		page,
	}) => {
		const tab = await findTabKey(page);
		await page.setViewportSize(viewport);
		await page.goto('/');
		await expect(page.locator('main [data-index]').first()).toBeVisible();
		await page.getByRole('button', { name: en.TYPING.SETTINGS }).click();
		const dialog = page.getByRole('dialog', { name: en.TYPING.SETTINGS });
		await expect(dialog).toBeVisible();

		await expect(dialog.getByRole('radiogroup')).toHaveCount(3);
		// once still: from md the panel grows in as it opens
		await expect(dialog).not.toHaveAttribute('data-starting-style');
		await expect
			.poll(() =>
				dialog.evaluate(
					(panel) => panel.getAnimations({ subtree: true }).length
				)
			)
			.toBe(0);
		const closed = await dialog.evaluate((panel: HTMLElement) => ({
			height: panel.offsetHeight,
			inside: panel.scrollHeight,
		}));
		expect(closed.height).toBeLessThanOrEqual(viewport.height);
		// nothing to scroll inside it either
		expect(closed.inside).toBeLessThanOrEqual(closed.height + 1);

		// by keyboard: the three, then Advanced settings, then what it opens
		const advanced = dialog.getByRole('button', {
			name: en.TYPING.SETTINGS_ADVANCED,
		});
		await expect(
			dialog.getByRole('radio', { name: en.TYPING.ERROR_LENIENT })
		).toBeFocused();
		for (let stop = 0; stop < 3; stop++) await page.keyboard.press(tab);
		await expect(advanced).toBeFocused();
		await expect(advanced).toHaveAttribute('aria-expanded', 'false');
		await page.keyboard.press('Enter');
		await expect(advanced).toHaveAttribute('aria-expanded', 'true');
		await page.keyboard.press(tab);
		await expect(
			dialog.getByRole('radio', { name: en.TYPING.TYPOGRAPHY_RELAXED })
		).toBeFocused();
		const open = await dialog.evaluate((panel) => panel.scrollHeight);
		expect(open).toBeGreaterThan(closed.inside * 2);
	});
}

test('a setting chosen with the keyboard: a new run with it, kept after a reload', async ({
	page,
}) => {
	await page.goto('/');
	const chars = page.locator('main [data-index]');
	await expect(chars.first()).toBeVisible();
	const [firstLine] = await textToType(page);

	// the dialog opens on the first choice's chosen option (a radio group's
	// one Tab stop); the arrow keys move and choose (plan 10b)
	await page.getByRole('button', { name: en.TYPING.SETTINGS }).click();
	const lenient = page.getByRole('radio', { name: en.TYPING.ERROR_LENIENT });
	await expect(lenient).toBeFocused();
	await page.keyboard.press('ArrowRight');
	const strict = page.getByRole('radio', { name: en.TYPING.ERROR_STRICT });
	await expect(strict).toBeFocused();
	await expect(strict).toBeChecked();
	await page.keyboard.press('Escape');

	// strict: a wrong key holds the caret, the right one corrects it
	await page.keyboard.type('#');
	await expect(chars.nth(0)).toHaveClass(/text-typing-incorrect/);
	await page.keyboard.type(firstLine[0]);
	await expect(chars.nth(0)).toHaveClass(/text-typing-corrected/);

	await page.reload();
	await page.getByRole('button', { name: en.TYPING.SETTINGS }).click();
	await expect(
		page.getByRole('radio', { name: en.TYPING.ERROR_STRICT })
	).toBeChecked();
});

test('a setting chosen in one tab reaches the run in another', async ({
	page,
}) => {
	const other = await page.context().newPage();
	await stubAnonymousVisitor(other);
	await other.goto('/');
	await expect(other.locator('main [data-index]').first()).toBeVisible();
	// line ends a space by default since 12.9: no return mark
	await expect(other.locator('main')).not.toContainText(BREAK_MARK);

	await page.goto('/');
	await page.getByRole('button', { name: en.TYPING.SETTINGS }).click();
	// everything but the general three is under Advanced (12.10)
	await openAdvanced(page);
	await page.getByRole('radio', { name: en.TYPING.BREAKS_ENTER }).click();

	// Enter chosen in this tab: the other's run shows the mark
	await expect(other.locator('main')).toContainText(BREAK_MARK);
});

test('the settings on a short phone: the top of a tall panel scrolls into view', async ({
	page,
}) => {
	await page.setViewportSize({ width: 375, height: 667 });
	await page.goto('/');
	await page.getByRole('button', { name: en.TYPING.SETTINGS }).click();
	const dialog = page.getByRole('dialog', { name: en.TYPING.SETTINGS });
	await expect(dialog).toBeVisible();

	// the panel is taller than the screen: scrolled to its top, its title
	// and close button show (they were above the screen, out of reach)
	const top = await page.evaluate(async () => {
		const layer = document.querySelector('[data-slot="dialog-viewport"]')!;
		layer.scrollTo(0, 0);
		await new Promise((done) => requestAnimationFrame(done));
		const title = document.querySelector('[role="dialog"] h2')!;
		const close = document.querySelector('[data-slot="dialog-close"]')!;
		return {
			panelTaller: layer.scrollHeight > layer.clientHeight,
			title: title.getBoundingClientRect().top,
			close: close.getBoundingClientRect().top,
		};
	});
	expect(top.panelTaller).toBe(true);
	expect(top.title).toBeGreaterThanOrEqual(0);
	expect(top.close).toBeGreaterThanOrEqual(0);
});

test('the settings in forced colours: the chosen option readable on the highlight', async ({
	page,
	browserName,
}) => {
	await page.emulateMedia({ forcedColors: 'active' });
	await page.goto('/');
	await page.getByRole('button', { name: en.TYPING.SETTINGS }).click();
	const chosen = page.getByRole('radio', { name: en.TYPING.ERROR_LENIENT });
	await expect(chosen).toBeChecked();

	// the system's highlight pair, and none of the browser's own changes:
	// it puts a plate of the page's colour behind text, which hid the
	// highlight's text (seen in Chromium, plan 10b)
	await expect(chosen).toHaveCSS(
		'background-color',
		await computedColour(page, 'Highlight')
	);
	await expect(chosen).toHaveCSS(
		'color',
		await computedColour(page, 'HighlightText')
	);
	// Safari has no forced colours, nor the property
	if (browserName !== 'webkit') {
		await expect(chosen).toHaveCSS('forced-color-adjust', 'none');
	}
});

/**
 * A figure's label in the results, its whole text: the chart's legend
 * names two of them too ("Speed", "Raw speed").
 *
 * @param results - The results' section.
 * @param label - The label.
 * @returns The label's term.
 */
function figureLabel(results: Locator, label: string) {
	return results.locator('dt').filter({ hasText: new RegExp(`^${label}$`) });
}

/**
 * Types the text shown to its end, a key every 10 ms (the run lasts over a
 * second, so its results have a chart), then waits for the results.
 *
 * @param page - The test's page, on the typing page.
 * @returns The results' section.
 */
async function finishRun(page: Page) {
	await expect(page.locator('main [data-index]').first()).toBeVisible();
	const lines = await textToType(page);
	for (const [i, line] of lines.entries()) {
		if (i > 0) await page.keyboard.press('Enter');
		await page.keyboard.type(line, { delay: 10 });
	}
	const results = page.getByRole('region', { name: en.TYPING.RESULTS });
	await expect(
		results.getByRole('img', { name: en.TYPING.CHART_LABEL })
	).toBeVisible();
	return results;
}

// the results in the room the text had: header, text's line and footer
// where they were while typing (owner, 12.5j-5: "the visual layout of the
// header text content and footer will be identical for both"); at 667 px,
// the least the typing page needs at 1280 with Medium text (12.5j-4; 631
// until the keyboard shortcuts joined it, 12.11; 715 with Extra Large, the
// default since 12.9)
for (const height of [667, 900]) {
	test(`the results fit the typing page's 1280 × ${height} window: the figures left of the chart, no bar, 40 px above Restart (owner, 12.5j-5)`, async ({
		page,
	}) => {
		await page.setViewportSize({ width: 1280, height });
		await page.goto('/?kind=practice&id=1');
		const results = await finishRun(page);

		await expect
			.poll(() =>
				page.evaluate(
					() => document.documentElement.scrollHeight - window.innerHeight
				)
			)
			.toBe(0);
		const footer = await page.getByRole('contentinfo').boundingBox();
		expect(footer!.y + footer!.height).toBeCloseTo(height, 0);
		// "WPM and accuracy ... next to the other metrics ... on the left"
		const [speed, raw, chart] = await Promise.all([
			figureLabel(results, en.TYPING.RESULT_SPEED).boundingBox(),
			figureLabel(results, en.TYPING.RESULT_RAW).boundingBox(),
			results.getByRole('img', { name: en.TYPING.CHART_LABEL }).boundingBox(),
		]);
		expect(chart!.x).toBeGreaterThan(speed!.x + speed!.width);
		expect(chart!.x).toBeGreaterThan(raw!.x + raw!.width);
		// "we don't need to show the progress bar since typing is finished"
		await expect(page.locator('[data-progress]')).toHaveCount(0);
		const restart = page.getByRole('button', { name: en.TYPING.RESTART });
		expect(await spaceBetween(results, restart)).toBe(40);
	});
}

test('on a phone the results stay one column, the chart under the figures, no bar, 40 px above Restart (owner, 12.5j-5)', async ({
	page,
}) => {
	await page.setViewportSize({ width: 375, height: 667 });
	await page.goto('/?kind=practice&id=1');
	const results = await finishRun(page);

	// the chart under the speed and accuracy, then the details (9.3l: 3a)
	const [accuracy, chart, raw] = await Promise.all([
		figureLabel(results, en.TYPING.RESULT_ACCURACY).boundingBox(),
		results.getByRole('img', { name: en.TYPING.CHART_LABEL }).boundingBox(),
		figureLabel(results, en.TYPING.RESULT_RAW).boundingBox(),
	]);
	expect(chart!.y).toBeGreaterThan(accuracy!.y + accuracy!.height);
	expect(raw!.y).toBeGreaterThan(chart!.y + chart!.height);
	await expect(page.locator('[data-progress]')).toHaveCount(0);
	const restart = page.getByRole('button', { name: en.TYPING.RESTART });
	expect(await spaceBetween(results, restart)).toBe(40);
});

test('a setting changed after the finish: the results stay, the next run takes it', async ({
	page,
}) => {
	await page.goto('/');
	const chars = page.locator('main [data-index]');
	await expect(chars.first()).toBeVisible();
	const lines = await textToType(page);
	for (const [i, line] of lines.entries()) {
		if (i > 0) await page.keyboard.press('Enter');
		await page.keyboard.type(line, { delay: 10 });
	}
	const results = page.getByRole('region', { name: en.TYPING.RESULTS });
	await expect(results).toBeVisible();

	// owner, 10c: the results stay, the setting is for the next run
	await page.getByRole('button', { name: en.TYPING.SETTINGS }).click();
	await page.getByRole('radio', { name: en.TYPING.ERROR_STRICT }).click();
	await page.keyboard.press('Escape');
	await expect(page.getByRole('dialog')).toBeHidden();
	await expect(results).toBeVisible();

	await page.getByRole('button', { name: en.TYPING.RESTART }).click();
	await expect(results).toBeHidden();
	await page.keyboard.type('#');
	await expect(chars.nth(0)).toHaveClass(/text-typing-incorrect/);
	await page.keyboard.type(lines[0][0]);
	await expect(chars.nth(0)).toHaveClass(/text-typing-corrected/);
});

test("the caret's look from the settings: a box around the next character, jumping, the run kept", async ({
	page,
}) => {
	await page.goto('/');
	const chars = page.locator('main [data-index]');
	await expect(chars.first()).toBeVisible();
	const [firstLine] = await textToType(page);
	await page.keyboard.type(firstLine[0]);

	// display settings (plan 10d): applied at once, never a new run
	await page.getByRole('button', { name: en.TYPING.SETTINGS }).click();
	// everything but the general three is under Advanced (12.10)
	await openAdvanced(page);
	await page.getByRole('radio', { name: en.TYPING.CARET_BLOCK }).click();
	await page
		.getByRole('radiogroup', { name: en.TYPING.SETTING_SMOOTH_CARET })
		.getByRole('radio', { name: en.TYPING.SETTING_OFF })
		.click();
	await page.keyboard.press('Escape');
	await expect(page.getByRole('dialog')).toBeHidden();
	await expect(chars.nth(0)).toHaveClass(/text-typing-correct/);

	// the box is the next character's, and it doesn't slide
	const caret = page.locator('main [data-caret="block"]');
	await expect(caret).toBeVisible();
	const [box, next] = await Promise.all([
		caret.boundingBox(),
		chars.nth(1).boundingBox(),
	]);
	expect(Math.abs(box!.x - next!.x)).toBeLessThanOrEqual(1);
	expect(Math.abs(box!.width - next!.width)).toBeLessThanOrEqual(1);
	await expect(caret).toHaveCSS('transition-duration', '0s');

	// in forced colours the outline takes the visitor's text colour
	await page.emulateMedia({ forcedColors: 'active' });
	await expect(caret).toHaveCSS(
		'outline-color',
		await computedColour(page, 'CanvasText')
	);
});

test('the live figures from the settings: accuracy shown, speed hidden, the run kept', async ({
	page,
}) => {
	await page.goto('/');
	const chars = page.locator('main [data-index]');
	await expect(chars.first()).toBeVisible();
	const [firstLine] = await textToType(page);
	// one right key, one wrong one
	await page.keyboard.type(firstLine[0]);
	await page.keyboard.type('#');

	// display settings (plan 10e): applied at once, never a new run
	await page.getByRole('button', { name: en.TYPING.SETTINGS }).click();
	// everything but the general three is under Advanced (12.10)
	await openAdvanced(page);
	await page
		.getByRole('radiogroup', { name: en.TYPING.SETTING_LIVE_ACCURACY })
		.getByRole('radio', { name: en.TYPING.SETTING_ON })
		.click();
	await page
		.getByRole('radiogroup', { name: en.TYPING.SETTING_LIVE_SPEED })
		.getByRole('radio', { name: en.TYPING.SETTING_OFF })
		.click();
	await page.keyboard.press('Escape');
	await expect(page.getByRole('dialog')).toBeHidden();

	await expect(chars.nth(1)).toHaveClass(/text-typing-incorrect/);
	const row = page.locator('main dl').first();
	await expect(row).toContainText(
		en.TYPING.ACCURACY_VALUE.replace('{{value}}', '50%')
	);
	await expect(row).not.toContainText('wpm');
});

test('the lines and text size from the settings: a taller window, bigger text, the run kept', async ({
	page,
}) => {
	await page.goto('/');
	const chars = page.locator('main [data-index]');
	await expect(chars.first()).toBeVisible();
	const [firstLine] = await textToType(page);
	await page.keyboard.type(firstLine[0]);

	// display settings (plan 10f): applied at once, never a new run
	await page.getByRole('button', { name: en.TYPING.SETTINGS }).click();
	// everything but the general three is under Advanced (12.10)
	await openAdvanced(page);
	await page
		.getByRole('radiogroup', { name: en.TYPING.SETTING_LINES })
		.getByRole('radio', { name: en.TYPING.LINES_5 })
		.click();
	await page
		.getByRole('radiogroup', { name: en.TYPING.SETTING_FONT_SIZE })
		.getByRole('radio', { name: en.TYPING.SIZE_XL })
		.click();
	await page.keyboard.press('Escape');
	await expect(page.getByRole('dialog')).toBeHidden();
	await expect(chars.nth(0)).toHaveClass(/text-typing-correct/);

	// 30 px text, and a window five of its lines tall
	await expect(chars.nth(0)).toHaveCSS('font-size', '30px');
	const window = chars
		.nth(0)
		.locator('xpath=ancestor::*[contains(@class, "overflow-hidden")][1]');
	const [height, lineHeight] = await window.evaluate((box) => [
		box.getBoundingClientRect().height,
		parseFloat(getComputedStyle(box).lineHeight),
	]);
	expect(Math.abs(height - 5 * lineHeight)).toBeLessThanOrEqual(1);

	// the caret still on the next character, in the new size
	const [caret, next] = await Promise.all([
		page.locator('main [data-caret]').boundingBox(),
		chars.nth(1).boundingBox(),
	]);
	expect(Math.abs(caret!.x - next!.x)).toBeLessThanOrEqual(1);
	expect(Math.abs(caret!.height - next!.height)).toBeLessThanOrEqual(1);
});

test('the font from the settings: IBM Plex Mono, downloaded only once chosen, the run kept', async ({
	page,
}) => {
	const plexFiles: string[] = [];
	page.on('request', (request) => {
		if (request.url().includes('/ibm-plex-mono-'))
			plexFiles.push(request.url());
	});
	await page.goto('/');
	const chars = page.locator('main [data-index]');
	await expect(chars.first()).toBeVisible();
	await page.evaluate(() => document.fonts.ready);
	// declared for every page, but a font is fetched only when text uses it
	expect(plexFiles).toEqual([]);
	const [firstLine] = await textToType(page);
	await page.keyboard.type(firstLine[0]);

	// a display setting (plan 10g): applied at once, never a new run
	await page.getByRole('button', { name: en.TYPING.SETTINGS }).click();
	// everything but the general three is under Advanced (12.10)
	await openAdvanced(page);
	const fontChoice = page.getByRole('combobox', {
		name: en.TYPING.SETTING_FONT,
	});
	await fontChoice.selectOption({ label: 'IBM Plex Mono' });
	// the dropdown shows the chosen font's name in that font (owner, 10g)
	await expect(fontChoice).toHaveCSS('font-family', /^"?IBM Plex Mono/);
	await page.keyboard.press('Escape');
	await expect(page.getByRole('dialog')).toBeHidden();
	await expect(chars.nth(0)).toHaveClass(/text-typing-correct/);
	await page.evaluate(() => document.fonts.ready);

	// the Latin file only, for an English text, and the text drawn in it
	expect(plexFiles).toHaveLength(1);
	// the build adds a hash to the name
	expect(plexFiles[0]).toMatch(
		/\/ibm-plex-mono-latin-400-normal-[\w-]+\.woff2$/
	);
	// Chromium writes the name in quotes, Firefox and WebKit don't
	await expect(chars.nth(0)).toHaveCSS('font-family', /^"?IBM Plex Mono/);
	expect(
		await page.evaluate(() => document.fonts.check('20px "IBM Plex Mono"'))
	).toBe(true);
	// a monospace: every letter as wide
	const widths = await chars.evaluateAll((spans) =>
		spans
			.filter((span) => /\p{L}/u.test(span.textContent ?? ''))
			.map((span) => span.getBoundingClientRect().width)
	);
	expect(Math.max(...widths) - Math.min(...widths)).toBeLessThan(0.1);

	// the caret still on the next character, in the new font. It slides
	// there in 100 ms (the smooth caret, on by default), so wait for it to
	// arrive: measured at once, it was caught on its way about 1 run in
	// 100 (2.45 px short, Chromium and WebKit; found in 11g-3a)
	await expect
		.poll(async () => {
			const [caret, next] = await Promise.all([
				page.locator('main [data-caret]').boundingBox(),
				chars.nth(1).boundingBox(),
			]);
			return Math.abs(caret!.x - next!.x);
		})
		.toBeLessThanOrEqual(1);
});

for (const style of ['classic', 'modern'] as const) {
	test(`the first font in the settings is named for the font the text is drawn in (${style})`, async ({
		page,
	}) => {
		await page.addInitScript(
			([settingKey, visualStyle]) => {
				localStorage.setItem(
					settingKey,
					JSON.stringify({ themeMode: 'light', visualStyle })
				);
			},
			[APP_SETTING, style] as const
		);
		await page.goto('/');
		const first = page.locator('main [data-index]').first();
		await expect(first).toBeVisible();

		await page.getByRole('button', { name: en.TYPING.SETTINGS }).click();
		await openAdvanced(page);
		const font = page.getByRole('combobox', { name: en.TYPING.SETTING_FONT });
		const shown = await font.evaluate(
			(select: HTMLSelectElement) => select.selectedOptions[0].textContent
		);

		// owner, 10g: the font's own name, so it must be the one in use
		// (Tinos; Figtree, whose family is "Figtree Variable"); Chromium
		// quotes the family, Firefox and WebKit don't
		const family = await first.evaluate(
			(char) => getComputedStyle(char).fontFamily
		);
		expect(family.replace(/^"/, '').startsWith(shown!)).toBe(true);
	});
}

// The shortcuts in the settings (owner, 10g): each description beside its
// keys where the panel has room (a 360 px phone, the commonest Android
// width, in English and French), under them where it hasn't (320 px)
for (const [width, beside] of [
	[360, true],
	[320, false],
] as const) {
	for (const [address, name] of [
		['/', en.TYPING.SETTINGS],
		['/fr/', fr.TYPING.SETTINGS],
	] as const) {
		test(`the shortcuts at ${width} px (${address}): each description ${beside ? 'beside' : 'under'} its keys`, async ({
			page,
		}) => {
			await page.setViewportSize({ width, height: 900 });
			await page.goto(address);
			await page.getByRole('button', { name }).click();
			// the shortcuts under Advanced settings (12.10)
			await openAdvanced(page, address === '/fr/' ? fr : en);
			const list = page.getByRole('dialog').locator('dl');
			await expect(list).toBeVisible();
			await page.evaluate(() => document.fonts.ready);

			const pairs = await list.evaluate((dl) =>
				[...dl.querySelectorAll('dt')].map((term) => {
					const keys = term.getBoundingClientRect();
					const said = term.nextElementSibling!.getBoundingClientRect();
					return {
						keysRight: keys.right,
						keysTop: keys.top,
						keysBottom: keys.bottom,
						saidLeft: said.left,
						saidTop: said.top,
					};
				})
			);
			for (const pair of pairs) {
				if (beside) {
					expect(pair.saidLeft).toBeGreaterThan(pair.keysRight);
					expect(Math.abs(pair.saidTop - pair.keysTop)).toBeLessThan(8);
				} else {
					expect(pair.saidTop).toBeGreaterThanOrEqual(pair.keysBottom);
				}
			}
			// nothing past the screen's edge
			expect(
				await page.evaluate(() => document.documentElement.scrollWidth)
			).toBeLessThanOrEqual(width);
		});
	}
}
