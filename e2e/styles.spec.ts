import { expect, test, type Locator, type Page } from '@playwright/test';

import en from '../src/i18n/en/common.json' with { type: 'json' };
import { SITE_NAME } from '../src/constants/site';
import { stubAnonymousVisitor } from './support/stubApi';

// The two visual styles' type, in the built app (plan 3.2b). Classic sets
// labels (buttons, page titles, the section bar) in spaced
// capitals and underlines the current page or choice; Modern shows labels
// as written and makes the current one bold (owner). The wordmark is in
// capitals in both.

type Style = 'classic' | 'modern';

test.beforeEach(async ({ page }) => {
	await stubAnonymousVisitor(page);
});

/**
 * Switches the page to a style. Until the style setting exists (plan 3.3),
 * Modern is the attribute set by hand, after the page has loaded.
 *
 * @param page - The test's page, already on the app.
 * @param style - The style to show.
 */
async function useStyle(page: Page, style: Style) {
	if (style === 'modern') {
		await page.evaluate(() =>
			document.documentElement.setAttribute('data-style', 'modern')
		);
	}
}

/**
 * The computed type of an element.
 *
 * @param element - The element.
 * @returns Its text-transform, font size, letter spacing, font weight and
 *   text decoration line, as the browser computes them.
 */
function typeOf(element: Locator) {
	return element.evaluate((node) => {
		const style = getComputedStyle(node);
		return {
			case: style.textTransform,
			size: style.fontSize,
			spacing: style.letterSpacing,
			weight: style.fontWeight,
			line: style.textDecorationLine,
		};
	});
}

/** What each style's elements look like. */
const EXPECTED = {
	classic: {
		button: { case: 'uppercase', size: '12px', spacing: '1.2px' },
		title: { case: 'uppercase' },
		current: { line: 'underline' },
		wordmark: { case: 'uppercase' },
	},
	modern: {
		button: { case: 'none', size: '14px', spacing: 'normal' },
		title: { case: 'none' },
		current: { line: 'none', weight: '700' },
		wordmark: { case: 'uppercase' },
	},
} as const;

for (const style of ['classic', 'modern'] as const) {
	test.describe(`${style} style`, () => {
		test('a button, the page title and the wordmark', async ({ page }) => {
			await page.goto('/login');
			await useStyle(page, style);
			const main = page.getByRole('main');

			expect(
				await typeOf(main.getByRole('button', { name: en.AUTH.LOGIN }))
			).toMatchObject(EXPECTED[style].button);
			expect(
				await typeOf(main.getByRole('heading', { level: 1 }))
			).toMatchObject(EXPECTED[style].title);
			expect(
				await typeOf(page.getByRole('link', { name: SITE_NAME }).first())
			).toMatchObject(EXPECTED[style].wordmark);
		});

		test('the current section', async ({ page }) => {
			await page.setViewportSize({ width: 1280, height: 800 });
			await page.goto('/');
			await useStyle(page, style);
			const home = page
				.getByRole('navigation')
				.getByRole('link', { name: en.NAVIGATION.HOME });

			// Classic keeps the section bar's weight (500) on the current one
			expect(await typeOf(home)).toMatchObject({
				...EXPECTED[style].current,
				...(style === 'classic' ? { weight: '500' } : {}),
			});
			expect(await typeOf(home)).toMatchObject({
				case: EXPECTED[style].title.case,
			});
		});

		test("the mobile menu's current page and language", async ({ page }) => {
			await page.setViewportSize({ width: 375, height: 800 });
			await page.goto('/');
			await useStyle(page, style);

			await page
				.getByRole('button', { name: en.NAVIGATION.TOGGLE_MENU })
				.click();
			const menu = page.getByRole('dialog');
			const home = menu.getByRole('link', { name: en.NAVIGATION.HOME });
			await expect(home).toBeVisible();
			await menu.getByRole('button', { name: en.COMMON.LANGUAGE }).click();
			const english = menu.getByRole('button', { name: 'English' });
			await expect(english).toHaveAttribute('aria-pressed', 'true');

			// Classic keeps their own weight (400) on the current one
			const current = {
				...EXPECTED[style].current,
				...(style === 'classic' ? { weight: '400' } : {}),
			};
			expect(await typeOf(home)).toMatchObject(current);
			expect(await typeOf(english)).toMatchObject(current);
		});
	});
}
