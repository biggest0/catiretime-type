import { expect, test, type Page } from '@playwright/test';

import { APP_SETTING } from '../src/constants/keys';
import en from '../src/i18n/en/common.json' with { type: 'json' };
import { stubAnonymousVisitor, stubSignedInVisitor } from './support/stubApi';

// The theme script in index.html must show the saved theme and visual style
// before the app's JavaScript runs. The tests that block that JavaScript can
// only be passed by the script. They use the app's own storage key: if
// keys.ts and the script stop agreeing, the saved setting is missed and they
// fail.

test.beforeEach(async ({ page }) => {
	await stubAnonymousVisitor(page);
});

/**
 * Saves a setting the way the app does, before the page loads.
 *
 * @param page - The test's page.
 * @param setting - What to save, e.g. `{ themeMode: 'dark' }` (the shape
 *   saved before the visual style existed) or with a `visualStyle`.
 */
async function saveSetting(page: Page, setting: Record<string, string>) {
	await page.addInitScript(
		([key, value]) => localStorage.setItem(key, value),
		[APP_SETTING, JSON.stringify(setting)]
	);
}

/**
 * Stops the app's JavaScript from loading, leaving only index.html.
 *
 * @param page - The test's page.
 */
async function blockAppScripts(page: Page) {
	await page.route('**/assets/*.js', (route) => route.abort());
}

/**
 * Checks that both theme-color tags hold the page's background colour, so
 * the browser bar matches the theme on screen.
 *
 * @param page - The test's page.
 */
async function expectBrowserBarToMatchPage(page: Page) {
	const { background, tags } = await page.evaluate(() => {
		// compare colours, not spellings: the build shortens #ffffff to #fff,
		// and the browser turns any spelling into rgb()
		const toRgb = (colour: string) => {
			const probe = document.createElement('div');
			probe.style.color = colour;
			document.body.append(probe);
			const rgb = getComputedStyle(probe).color;
			probe.remove();
			return rgb;
		};

		return {
			background: getComputedStyle(document.body).backgroundColor,
			tags: [...document.querySelectorAll('meta[name="theme-color"]')].map(
				(tag) => toRgb(tag.getAttribute('content') ?? '')
			),
		};
	});

	expect(tags).toEqual([background, background]);
}

test.describe('on a light OS', () => {
	test.use({ colorScheme: 'light' });

	test('a saved dark theme shows before the JavaScript runs', async ({
		page,
	}) => {
		await saveSetting(page, { themeMode: 'dark' });
		await blockAppScripts(page);
		await page.goto('/');

		await expect(page.locator('html')).toHaveClass(/\bdark\b/);
		await expectBrowserBarToMatchPage(page);
	});

	test('the theme picked in the app survives a reload', async ({ page }) => {
		await page.goto('/');
		await page.getByRole('button', { name: /dark mode/i }).click();
		await expect(page.locator('html')).toHaveClass(/\bdark\b/);

		await page.reload();

		await expect(page.locator('html')).toHaveClass(/\bdark\b/);
		await expectBrowserBarToMatchPage(page);
	});
});

test.describe('on a dark OS', () => {
	test.use({ colorScheme: 'dark' });

	test('a saved light theme wins over the OS', async ({ page }) => {
		await saveSetting(page, { themeMode: 'light' });
		await blockAppScripts(page);
		await page.goto('/');

		await expect(page.locator('html')).not.toHaveClass(/\bdark\b/);
		await expectBrowserBarToMatchPage(page);
	});

	test('with nothing saved, the page follows the OS', async ({ page }) => {
		await blockAppScripts(page);
		await page.goto('/');

		await expect(page.locator('html')).toHaveClass(/\bdark\b/);
	});
});

test.describe('the visual style (plan 3.3)', () => {
	test('a saved Modern style shows before the JavaScript runs', async ({
		page,
	}) => {
		await saveSetting(page, { themeMode: 'light', visualStyle: 'modern' });
		await blockAppScripts(page);
		await page.goto('/');

		await expect(page.locator('html')).toHaveAttribute('data-style', 'modern');
		// the stylesheet's Modern block took over
		expect(
			await page.evaluate(() => getComputedStyle(document.body).fontFamily)
		).toMatch(/^"?Figtree Variable/);
	});

	test('with nothing saved, the page is Classic', async ({ page }) => {
		await blockAppScripts(page);
		await page.goto('/');

		await expect(page.locator('html')).toHaveAttribute('data-style', 'classic');
	});

	test("a Modern page downloads Modern's font, never Classic's", async ({
		page,
	}) => {
		// a first paint in Classic would fetch Tinos and Cardo too
		const fonts: string[] = [];
		page.on('request', (request) => {
			if (request.url().endsWith('.woff2')) fonts.push(request.url());
		});
		await saveSetting(page, { themeMode: 'light', visualStyle: 'modern' });
		await page.goto('/login');
		await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
		await page.evaluate(() => document.fonts.ready);

		expect(fonts.some((url) => url.includes('/figtree-'))).toBe(true);
		expect(fonts.filter((url) => /\/(tinos|cardo)-/.test(url))).toEqual([]);
	});

	test('the style picked in the mobile menu survives a reload (owner, plan 3.4)', async ({
		page,
	}) => {
		await page.setViewportSize({ width: 375, height: 800 });
		await page.goto('/');

		await page.getByRole('button', { name: en.NAVIGATION.TOGGLE_MENU }).click();
		await page
			.getByRole('dialog')
			.getByRole('group', { name: en.THEME.STYLE })
			.getByRole('button', { name: en.THEME.MODERN })
			.click();
		await expect(page.locator('html')).toHaveAttribute('data-style', 'modern');

		await page.reload();

		await expect(page.locator('html')).toHaveAttribute('data-style', 'modern');
	});

	test('the desktop header has no style control (owner, plan 3.4)', async ({
		page,
	}) => {
		await page.setViewportSize({ width: 1280, height: 800 });
		await page.goto('/');
		await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

		await expect(
			page.getByRole('banner').getByRole('group', { name: en.THEME.STYLE })
		).toHaveCount(0);
	});

	test('a signed-out desktop visitor picks the style in the footer, kept after a reload (owner, plan 3.4)', async ({
		page,
	}) => {
		await page.setViewportSize({ width: 1280, height: 800 });
		await page.goto('/');

		await page
			.getByRole('contentinfo')
			.getByRole('group', { name: en.THEME.STYLE })
			.getByRole('button', { name: en.THEME.MODERN })
			.click();
		await expect(page.locator('html')).toHaveAttribute('data-style', 'modern');

		await page.reload();

		await expect(page.locator('html')).toHaveAttribute('data-style', 'modern');
	});

	test('the account page offers the style, applied at once', async ({
		page,
	}) => {
		await stubSignedInVisitor(page);
		await page.setViewportSize({ width: 1280, height: 800 });
		await page.goto('/account');

		await page
			.getByRole('main')
			.getByRole('group', { name: en.THEME.STYLE })
			.getByRole('button', { name: en.THEME.MODERN })
			.click();

		await expect(page.locator('html')).toHaveAttribute('data-style', 'modern');
	});
});
