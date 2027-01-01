import { expect, test, type Locator, type Page } from '@playwright/test';

import en from '../src/i18n/en/common.json' with { type: 'json' };
import { APP_SETTING } from '../src/constants/keys';
import { SITE_NAME } from '../src/constants/site';
import { contrast } from './support/contrast';
import { findTabKey } from './support/keyboard';
import {
	stubAnonymousVisitor,
	stubForgotPassword,
	stubQuoteList,
	stubSignedInVisitor,
	TEST_USER,
} from './support/stubApi';

// The two visual styles' type, in the built app (plan 3.2b). Classic sets
// labels (buttons, page titles, the menu's headings) in spaced
// capitals and underlines the current page or choice; Modern shows labels
// as written and makes the current one bold (owner). The wordmark is in
// capitals in both. And buttons as drawn, in each style and theme: the main
// button's text readable on its fill at rest and hovered (K16), and a button
// that waits ("Resend in 30 Seconds") still readable, ring included (BX).

/** The contrast text needs on what's behind it (WCAG 1.4.3). */
const MIN_TEXT_CONTRAST = 4.5;

/** The contrast the focus ring needs against the page (WCAG 1.4.11). */
const MIN_RING_CONTRAST = 3;

type Style = 'classic' | 'modern';

test.beforeEach(async ({ page }) => {
	await stubAnonymousVisitor(page);
});

/**
 * Saves a visual style and a theme the way the app does, before the page
 * loads.
 *
 * @param page - The test's page, not yet on the app.
 * @param style - The style to show.
 * @param themeMode - The theme: 'system' (the default; the browsers ask for
 *   light), 'light' or 'dark'.
 */
async function useStyle(page: Page, style: Style, themeMode = 'system') {
	await page.addInitScript(
		([key, value]) => localStorage.setItem(key, value),
		[APP_SETTING, JSON.stringify({ themeMode, visualStyle: style })]
	);
}

/**
 * The colours a button is drawn in: its text, its fill and its focus ring,
 * as they show on the page. A translucent fill (a hover tint at 80%) is
 * laid over the page's background first, as the browser paints it, and a
 * button below full opacity is mixed with the page, text and ring included
 * (at 50%, half and half), so each ratio is the one a visitor sees.
 *
 * @param button - The button.
 * @returns `text`, `fill`, `ring` (its outline colour, whether or not one
 *   is drawn) and `page` (the page's background), each as `rgb(r, g, b)`.
 */
function drawnColours(button: Locator) {
	return button.evaluate((node) => {
		/**
		 * Any CSS colour (`oklab(…)`, `color-mix(…)`…) as red, green, blue
		 * and alpha, read back from a one-pixel canvas.
		 *
		 * @param colour - A computed colour.
		 * @returns Its channels, 0–255, and its alpha, 0–1.
		 */
		const channels = (colour: string) => {
			const canvas = document.createElement('canvas');
			canvas.width = 1;
			canvas.height = 1;
			const context = canvas.getContext('2d')!;
			context.fillStyle = colour;
			context.fillRect(0, 0, 1, 1);
			const [red, green, blue, alpha] = context.getImageData(0, 0, 1, 1).data;
			return { rgb: [red, green, blue], alpha: alpha / 255 };
		};
		/**
		 * Two colours mixed, as a translucent one shows over another.
		 *
		 * @param top - The colour on top, as `[r, g, b]`.
		 * @param under - The colour under it, as `[r, g, b]`.
		 * @param alpha - How much of `top` shows, 0–1.
		 * @returns The colour that shows, as `[r, g, b]`.
		 */
		const mix = (top: number[], under: number[], alpha: number) =>
			top.map((value, i) => Math.round(value * alpha + under[i] * (1 - alpha)));
		/**
		 * One colour painted over another.
		 *
		 * @param top - The colour on top, as CSS (may be translucent).
		 * @param under - The opaque colour under it, as `[r, g, b]`.
		 * @returns The colour that shows, as `[r, g, b]`.
		 */
		const over = (top: string, under: number[]) => {
			const { rgb, alpha } = channels(top);
			return mix(rgb, under, alpha);
		};

		const style = getComputedStyle(node);
		const page = channels(getComputedStyle(document.body).backgroundColor).rgb;
		const fill = over(style.backgroundColor, page);
		const text = over(style.color, fill);
		const ring = over(style.outlineColor, page);

		// the button's opacity times its parents': the whole button, text
		// and ring included, is mixed with the page by that much
		let opacity = 1;
		for (let element: Element | null = node; element;) {
			opacity *= Number(getComputedStyle(element).opacity);
			element = element.parentElement;
		}
		const shown = (colour: number[]) =>
			`rgb(${mix(colour, page, opacity).join(', ')})`;

		return {
			text: shown(text),
			fill: shown(fill),
			ring: shown(ring),
			page: `rgb(${page.join(', ')})`,
		};
	});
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
		// a page's title in capitals in every style (owner, Type 12.5i-2c,
		// after it: "lets uppercase the various page labels")
		title: { case: 'uppercase' },
		current: { line: 'none', weight: '700' },
		wordmark: { case: 'uppercase' },
	},
} as const;

for (const style of ['classic', 'modern'] as const) {
	test.describe(`${style} style`, () => {
		test('a button, the page title and the wordmark', async ({ page }) => {
			await useStyle(page, style);
			await page.goto('/login');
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

		for (const themeMode of ['light', 'dark']) {
			test(`the main button's text is readable on its fill, at rest and hovered (${themeMode})`, async ({
				page,
			}) => {
				await useStyle(page, style, themeMode);
				await page.goto('/login');
				const button = page
					.getByRole('main')
					.getByRole('button', { name: en.AUTH.LOGIN, exact: true });
				await expect(button).toBeVisible();

				for (const state of ['at rest', 'hovered']) {
					if (state === 'hovered') await button.hover();
					// buttons fade their colours over 150 ms: read once it's done
					await expect
						.poll(() => button.evaluate((node) => node.getAnimations().length))
						.toBe(0);
					const { text, fill } = await drawnColours(button);

					expect(
						contrast(text, fill),
						`${state}: ${text} on ${fill}`
					).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
				}
			});

			test(`a waiting button's text and focus ring are readable, at rest and hovered (BX, ${themeMode})`, async ({
				page,
			}) => {
				const tabKey = await findTabKey(page);
				await stubForgotPassword(page);
				await useStyle(page, style, themeMode);
				await page.goto('/reset-password');
				await page.getByLabel(en.AUTH.EMAIL).fill(TEST_USER.email);
				await page
					.getByRole('button', { name: en.AUTH.SEND_RESET_LINK })
					.click();
				// the sent view: focus on its heading, then the resend button,
				// waiting 30 seconds ("Resend in 30 Seconds") and marked unavailable
				await expect(
					page.getByRole('heading', {
						level: 1,
						name: en.PAGES.RESET_PASSWORD.SENT_TITLE,
					})
				).toBeFocused();
				const resend = page.getByRole('button', {
					name: en.AUTH.RESEND_IN_other.split('{{')[0],
				});
				await expect(resend).toHaveAttribute('aria-disabled', 'true');
				await page.keyboard.press(tabKey);
				await expect(resend).toBeFocused();

				for (const state of ['at rest', 'hovered']) {
					if (state === 'hovered') await resend.hover();
					await expect
						.poll(() => resend.evaluate((node) => node.getAnimations().length))
						.toBe(0);
					const { text, fill, ring, page: behind } = await drawnColours(resend);

					// a visitor reads the countdown: text 4.5:1, like any text
					expect(
						contrast(text, fill),
						`${state}: ${text} on ${fill}`
					).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
					// and the keyboard's ring 3:1, like every other (focus.spec.ts)
					expect(
						contrast(ring, behind),
						`${state}: ring ${ring} on ${behind}`
					).toBeGreaterThanOrEqual(MIN_RING_CONTRAST);
				}
			});
		}

		// the current page is marked only here since 0.7.1, when the header's
		// section bar gave way to the menu
		test("the menu's current page and language", async ({ page }) => {
			await page.setViewportSize({ width: 375, height: 800 });
			await useStyle(page, style);
			await page.goto('/');

			await page.getByRole('button', { name: en.NAVIGATION.MENU }).click();
			const menu = page.getByRole('dialog');
			const home = menu.getByRole('link', { name: en.NAVIGATION.TYPE });
			await expect(home).toBeVisible();
			const english = menu
				.getByRole('group', { name: en.COMMON.LANGUAGE })
				.getByRole('button', { name: 'English' });
			await expect(english).toHaveAttribute('aria-pressed', 'true');

			// Classic keeps their own weight on the current one: the page's
			// link its 400, the language its row's 500, as the style row's
			// (12.8: the language row drawn like it)
			expect(await typeOf(home)).toMatchObject({
				...EXPECTED[style].current,
				...(style === 'classic' ? { weight: '400' } : {}),
			});
			expect(await typeOf(english)).toMatchObject({
				...EXPECTED[style].current,
				...(style === 'classic' ? { weight: '500' } : {}),
			});
		});

		test("Browse's navigator: the section shown underlined, and only it (owner, after 12.5i-2)", async ({
			page,
		}) => {
			await stubQuoteList(page);
			await useStyle(page, style);
			await page.goto('/browse/?section=quotes');
			const links = page
				.getByRole('navigation', { name: en.PAGES.BROWSE.SECTIONS })
				.getByRole('link');
			// News, Quotes, Prose, Poems and Drills (Drills the fifth since
			// 12.5i-3, whose commits left this at four)
			await expect(links).toHaveCount(5);

			for (const link of await links.all()) {
				const shown = (await link.getAttribute('aria-current')) === 'true';
				expect(await typeOf(link)).toMatchObject({
					line: shown ? 'underline' : 'none',
					weight: '400',
				});
			}
			await expect(
				links.filter({ hasText: en.TYPING.KIND_QUOTE })
			).toHaveAttribute('aria-current', 'true');
		});

		test('the chosen style on the account page', async ({ page }) => {
			await stubSignedInVisitor(page);
			await useStyle(page, style);
			await page.goto('/account');
			const chosen = page
				.getByRole('main')
				.getByRole('group', { name: en.THEME.STYLE })
				.getByRole('button', { pressed: true });

			// Classic keeps the buttons' weight (500) on the chosen one
			expect(await typeOf(chosen)).toMatchObject({
				...EXPECTED[style].current,
				...(style === 'classic' ? { weight: '500' } : {}),
			});
		});
	});
}
