import { expect, test, type Page, type Route } from '@playwright/test';

import { APP_SETTING, ROUTE_RELOAD_ATTEMPTED } from '../src/constants/keys';
import { PAGE_ROUTES } from '../src/constants/routes';
import { SITE_NAME } from '../src/constants/site';
import en from '../src/i18n/en/common.json' with { type: 'json' };
import { contrast } from './support/contrast';
import { findTabKey } from './support/keyboard';
import {
	giveSessionHint,
	stubAnonymousVisitor,
	TEST_USER,
} from './support/stubApi';

// Keyboard users find their place by the focus ring. index.css draws one ring
// for every link and button; the first tests walk the whole page with Tab
// and check each stop shows it, clearly enough to see (WCAG 1.4.11: 3:1
// against what's around it). The rest follow focus across navigations: a
// page built in the browser has to move it itself, as a page load would.

/** The contrast the ring needs against the page (WCAG 1.4.11). */
const MIN_RING_CONTRAST = 3;

test.beforeEach(async ({ page }) => {
	await stubAnonymousVisitor(page);
});

/** The space the ring takes outside a control: 2px wide, 2px from it. */
const RING_SPACE = 4;

/**
 * The space above a text field's text inside its box (`TextField`'s
 * `py-2`): Safari scrolls a field's text, not its box, to the padding's
 * edge, so the box's top is this far above it (index.css's clearance).
 */
const FIELD_TEXT_SPACE = 8;

/**
 * The room the clearance may keep beyond what the header needs: its 1rem
 * rounding. More, and a page whose header is shorter than the tallest
 * would leave a gap above a control (a clearance sized for the typing
 * page's bar on every page, say).
 */
const SPARE_SPACE = 16;

/**
 * Saves a theme and a visual style the way the app does, before the page
 * loads.
 *
 * @param page - The test's page.
 * @param themeMode - The mode to save: 'light' or 'dark'.
 * @param visualStyle - The style to save: 'classic' (the default) or
 *   'modern'.
 */
async function saveTheme(
	page: Page,
	themeMode: string,
	visualStyle = 'classic'
) {
	await page.addInitScript(
		([key, mode, style]) =>
			localStorage.setItem(
				key,
				JSON.stringify({ themeMode: mode, visualStyle: style })
			),
		[APP_SETTING, themeMode, visualStyle]
	);
}

for (const themeMode of ['light', 'dark']) {
	test(`every keyboard stop shows a clear focus ring (${themeMode})`, async ({
		page,
	}) => {
		// Tab, or Option+Tab in Safari, where plain Tab passes links by
		const tabKey = await findTabKey(page);
		await saveTheme(page, themeMode);
		// the not-found page: it adds a button-styled link to the header's and
		// footer's links
		await page.goto('/no-such-page');
		await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

		// every link and button a keyboard can reach (the brand row's menu
		// button is hidden at this width, the bar's shown)
		const stops = await page.locator('a[href]:visible, button:visible').count();
		expect(stops).toBeGreaterThan(8);

		const pageBackground = await page.evaluate(
			() => getComputedStyle(document.body).backgroundColor
		);
		const focused = page.locator(':focus');

		for (let stop = 0; stop < stops; stop += 1) {
			await page.keyboard.press(tabKey);
			// Each check retries until it passes: buttons fade their styles in
			// over 150 ms, so the first reading can be a colour in between.
			await expect(focused).toHaveCSS('outline-style', 'solid');
			await expect(focused).toHaveCSS('outline-width', '2px');
			await expect
				.poll(async () => {
					const ring = await focused.evaluate(
						(element) => getComputedStyle(element).outlineColor
					);
					return contrast(ring, pageBackground);
				})
				.toBeGreaterThanOrEqual(MIN_RING_CONTRAST);
		}
	});
}

test('Shift+Tab never leaves a control hidden under the header', async ({
	page,
}) => {
	const tabKey = await findTabKey(page);
	// short, so the form is out of view when the walk starts at the bottom
	await page.setViewportSize({ width: 1280, height: 500 });
	await page.goto(PAGE_ROUTES.LOGIN);
	await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
	// a message under each field makes the page taller still
	await page.getByRole('button', { name: en.AUTH.LOGIN, exact: true }).click();
	// from the footer, back up the page to the header. Going backwards, a
	// browser scrolls each control only just into the window: to the top
	// edge, where the sticky header covers it unless the page keeps room for
	// it (WCAG 2.4.11)
	await page.evaluate(() =>
		window.scrollTo(0, document.documentElement.scrollHeight)
	);
	await page
		.getByRole('contentinfo')
		.getByRole('link')
		.first()
		.evaluate((link) => link.focus({ preventScroll: true }));
	const header = page.getByRole('banner');
	const focused = page.locator(':focus');

	let checked = 0;
	for (let press = 0; press < 20; press += 1) {
		await page.keyboard.press(`Shift+${tabKey}`);
		if ((await header.locator(':focus').count()) > 0) break;
		// how far the top of the ring is below the header's bottom edge
		await expect
			.poll(() =>
				focused.evaluate(
					(element, ringSpace) =>
						element.getBoundingClientRect().top -
						ringSpace -
						document.querySelector('header')!.getBoundingClientRect().bottom,
					RING_SPACE
				)
			)
			.toBeGreaterThanOrEqual(0);
		checked += 1;
	}
	// the page's controls: Register, "Forgot password?", Log In, then the
	// password and email fields (Safari lines up a field's text, not its box,
	// with the padding's edge)
	expect(checked).toBeGreaterThanOrEqual(5);
	await expect(header.locator(':focus')).toHaveCount(1);
});

// the typing page, whose header holds its bar of choices (0.7.1), and a
// page whose header is the brand row alone
for (const address of ['/', PAGE_ROUTES.LOGIN]) {
	for (const width of [360, 1280]) {
		for (const visualStyle of ['classic', 'modern']) {
			test(`the page keeps room for the header above a focused control, and no more (${address}, ${width} px, ${visualStyle})`, async ({
				page,
			}) => {
				await saveTheme(page, 'light', visualStyle);
				await page.setViewportSize({ width, height: 800 });
				await page.goto(address);
				await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

				const { headerHeight, scrollPadding } = await page.evaluate(() => ({
					headerHeight: document
						.querySelector('header')!
						.getBoundingClientRect().height,
					scrollPadding: parseFloat(
						getComputedStyle(document.documentElement).scrollPaddingTop
					),
				}));

				// if the header grows (a taller bar, a third row), the padding
				// in index.css must grow with it: the header, the ring, and the
				// room Safari leaves above a field's box
				const needed = headerHeight + RING_SPACE + FIELD_TEXT_SPACE;
				expect(scrollPadding).toBeGreaterThanOrEqual(needed);
				// and no more than its rounding: the typing page's clearance is
				// its own (index.css, :has)
				expect(scrollPadding).toBeLessThanOrEqual(needed + SPARE_SPACE);
			});
		}
	}
}

test('a mouse click shows no focus ring', async ({ page }) => {
	await page.goto('/');
	// its label changes when clicked ("Switch to dark mode" ↔ "… light mode")
	const themeButton = page
		.getByRole('banner')
		.getByRole('button', { name: /mode$/i });

	await themeButton.click();

	// Chrome and Firefox give a clicked button focus, Safari doesn't: either
	// way a mouse user must see no ring
	await expect(themeButton).toHaveCSS('outline-style', 'none');
});

test('the language menu rings the item the keyboard is on', async ({
	page,
}) => {
	await page.goto('/');
	await page.getByRole('button', { name: 'Language' }).focus();

	await page.keyboard.press('Enter');
	// the menu opens a moment later, with the keyboard on its first item;
	// an ArrowDown sent before that would be lost
	await expect(
		page.getByRole('menuitemradio', { name: /English/ })
	).toBeFocused();
	await page.keyboard.press('ArrowDown');

	// upstream's grey highlight alone is 1.1:1 on the panel
	const current = page.getByRole('menuitemradio', { name: /Français/ });
	await expect(current).toBeFocused();
	await expect(current).toHaveCSS('outline-style', 'solid');
	await expect(current).toHaveCSS('outline-width', '2px');
});

test('the skip link is the first Tab stop and jumps to the content', async ({
	page,
}) => {
	const tabKey = await findTabKey(page);
	await page.goto('/no-such-page');
	// this page's code loads on demand: wait for it, as a visitor would. (Used
	// before it has arrived, the link focuses the content area instead.)
	await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
	const skipLink = page.getByRole('link', { name: 'Skip to main content' });
	// parked above the top edge until it has focus
	await expect(skipLink).not.toBeInViewport();

	await page.keyboard.press(tabKey);
	await expect(skipLink).toBeFocused();
	await expect(skipLink).toBeInViewport();
	await page.keyboard.press('Enter');

	await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
	// the address is unchanged: no "#main-content", no extra Back step
	await expect(page).toHaveURL('/no-such-page');
	// and Tab goes on into the page, not back through the header
	await page.keyboard.press(tabKey);
	await expect(
		page.getByRole('link', { name: en.PAGES.NOT_FOUND.HOME })
	).toBeFocused();
});

test('Tab reaches nothing under the loading cat, and the page once it goes (owner BI2)', async ({
	page,
}) => {
	const tabKey = await findTabKey(page);
	// the session check waits for an answer, given below: until then the
	// account page shows the cat over the header and footer
	let sessionCheck: Route | undefined;
	await giveSessionHint(page);
	await page.route('**/auth/user/refresh', (route) => {
		sessionCheck = route;
	});
	await page.goto(PAGE_ROUTES.ACCOUNT);
	await expect(page.getByRole('status')).toHaveText(en.COMMON.LOADING);

	// before: the skip link, then the header's controls, each hidden under
	// the cat (WCAG 2.4.11)
	for (let press = 0; press < 3; press += 1) {
		await page.keyboard.press(tabKey);
		await expect(page.locator(':focus')).toHaveCount(0);
	}

	await expect.poll(() => sessionCheck).toBeDefined();
	await sessionCheck?.fulfill({ status: 200, json: { user: TEST_USER } });
	await expect(
		page.getByRole('heading', { level: 1, name: en.PAGES.ACCOUNT.TITLE })
	).toBeVisible();
	await page.keyboard.press(tabKey);
	await expect(
		page.getByRole('link', { name: 'Skip to main content' })
	).toBeFocused();
});

test("a link followed by keyboard puts focus on the new page's heading", async ({
	page,
}) => {
	await page.goto('/');
	// the footer's link: before, focus stayed on it, below the window
	await page
		.getByRole('contentinfo')
		.getByRole('link', { name: 'Privacy' })
		.focus();

	await page.keyboard.press('Enter');

	const heading = page.getByRole('heading', {
		level: 1,
		name: en.PAGES.PRIVACY.TITLE,
	});
	await expect(heading).toBeFocused();
	// a heading isn't a control: focused by the app, it shows no ring
	await expect(heading).toHaveCSS('outline-style', 'none');
});

test("a link in the menu leaves focus on the new page's heading", async ({
	page,
}) => {
	await page.setViewportSize({ width: 375, height: 812 });
	await page.goto('/');
	await page.getByRole('button', { name: en.NAVIGATION.MENU }).click();
	const menu = page.getByRole('dialog');

	await menu.getByRole('link', { name: 'Log In' }).click();

	await expect(menu).toBeHidden();
	// not back on the menu's button, where a closing menu puts focus
	await expect(
		page.getByRole('heading', { level: 1, name: 'Log in' })
	).toBeFocused();
});

test("a page that fails to load leaves focus on the error's heading", async ({
	page,
}) => {
	// The privacy page's file can't be fetched. The app reloads by itself
	// once for a missing file (a tab left open across a deploy); this marks
	// that reload as just done, so the error message shows instead.
	await page.route('**/assets/PrivacyPolicyPage-*.js', (route) =>
		route.abort()
	);
	await page.addInitScript(
		(key) => sessionStorage.setItem(key, String(Date.now())),
		ROUTE_RELOAD_ATTEMPTED
	);
	await page.goto('/');
	await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
	await page
		.getByRole('contentinfo')
		.getByRole('link', { name: 'Privacy' })
		.focus();

	await page.keyboard.press('Enter');

	// before: focus on <main>, which has no name, so nothing was read out
	const heading = page.getByRole('heading', {
		level: 1,
		name: en.COMMON.PAGE_ERROR,
	});
	await expect(heading).toBeFocused();
	await expect(heading).toHaveCSS('outline-style', 'none');
});

test("a link to the page you're on scrolls back to the top", async ({
	page,
}) => {
	// a short window, scrolled part of the way: since 12.5j-3's one-row
	// footer the page at 500 px scrolls 205 px, short of the 400 this took
	await page.setViewportSize({ width: 1280, height: 400 });
	await page.goto('/');
	// well away from the top: WebKit lands a pixel off with Extra Large
	// text, the default since 12.9 (its heights fractional)
	await page.evaluate(() => window.scrollTo(0, 200));
	await expect
		.poll(() => page.evaluate(() => window.scrollY))
		.toBeGreaterThan(150);

	// the wordmark links to the home page, which is this page
	await page.getByRole('banner').getByRole('link', { name: SITE_NAME }).click();

	await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
});
