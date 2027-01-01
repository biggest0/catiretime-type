import { expect, test, type Locator, type Page } from '@playwright/test';

import { APP_SETTING, UI_LANGUAGE } from '../src/constants/keys';
import { PARENT_SITE, SITE_NAME } from '../src/constants/site';
import en from '../src/i18n/en/common.json' with { type: 'json' };
import fr from '../src/i18n/fr/common.json' with { type: 'json' };
import { stubAnonymousVisitor, stubSignedInVisitor } from './support/stubApi';
import { homeAddress } from './support/home';
import { findTabKey } from './support/keyboard';
import { spaceBetween } from './support/layout';

// Walks the app's pages as a visitor does, in the built app: each page from
// its own address, then from page to page by links and the Back button.
// Every test in the loop runs at a desktop and a phone size, because the
// header's controls are in a different place at each: the pages are in the
// menu at both since 0.7.1 (its button at the brand row's left), and each
// version of the row has its own account icon. The menu's own tests are at
// the end.

const SIZES = [
	{ name: 'desktop', viewport: { width: 1280, height: 720 } },
	// below Tailwind's `md`, the brand row's phone version
	{ name: 'phone', viewport: { width: 375, height: 812 } },
];

/**
 * Whether a box around an element cuts its focus ring: the shell's ring is
 * drawn 2 px outside it, 2 px wide (index.css), and an ancestor that clips
 * its overflow (up to the menu's panel) must hold all of it.
 *
 * @param element - The element, focused.
 * @returns The clipping ancestor's classes, or `null` when none cuts it.
 */
function ringClippedBy(element: Locator): Promise<string | null> {
	return element.evaluate((el) => {
		const RING = 4;
		const box = el.getBoundingClientRect();
		for (
			let up = el.parentElement;
			up && up.getAttribute('role') !== 'dialog';
			up = up.parentElement
		) {
			const style = getComputedStyle(up);
			if (style.overflowX === 'visible' && style.overflowY === 'visible')
				continue;
			const clip = up.getBoundingClientRect();
			if (
				box.top - RING < clip.top ||
				box.bottom + RING > clip.bottom ||
				box.left - RING < clip.left ||
				box.right + RING > clip.right
			)
				return up.className;
		}
		return null;
	});
}

/**
 * Opens the menu from the header's menu button shown at this size.
 *
 * @param page - The test's page, on a page of the app.
 * @param language - The page's language, which names the button and menu.
 * @returns The menu.
 */
async function openMenu(page: Page, language: typeof en = en) {
	await page
		.getByRole('banner')
		.getByRole('button', { name: language.NAVIGATION.MENU })
		.click();
	const menu = page.getByRole('dialog', {
		name: language.NAVIGATION.MENU_LABEL,
	});
	await expect(
		menu.getByRole('link', { name: language.NAVIGATION.TYPE })
	).toBeVisible();
	return menu;
}

/**
 * Follows a section's link, in the menu.
 *
 * @param page - The test's page.
 * @param name - The section's name, as the menu shows it.
 * @param language - The page's language.
 */
async function followSection(page: Page, name: string, language = en) {
	const menu = await openMenu(page, language);
	await menu.getByRole('navigation').getByRole('link', { name }).click();
	// the menu closes on any navigation
	await expect(menu).toBeHidden();
}

/** The title the browser tab shows for a page. */
const tabTitle = (pageTitle: string) => `${pageTitle} | ${SITE_NAME}`;

test.beforeEach(async ({ page }) => {
	await stubAnonymousVisitor(page);
});

/**
 * Checks which page is on screen, by its one main heading and its tab title,
 * and that it sits between the header and the footer.
 *
 * @param page - The test's page.
 * @param heading - The text of the page's `h1`.
 * @param title - The page's own title, without the site's name.
 */
async function expectPage(page: Page, heading: string, title: string) {
	await expect(
		page.getByRole('heading', { level: 1, name: heading })
	).toBeVisible();
	await expect(page).toHaveTitle(tabTitle(title));
	await expect(page.getByRole('banner')).toBeVisible();
	await expect(page.getByRole('contentinfo')).toBeVisible();
}

const expectHomePage = (page: Page) =>
	expectPage(page, en.SEO.HOME.TITLE, en.SEO.HOME.TITLE);
const expectBrowsePage = (page: Page) =>
	expectPage(page, en.SEO.BROWSE.TITLE, en.SEO.BROWSE.TITLE);
const expectStatsPage = (page: Page) =>
	expectPage(page, en.SEO.STATS.TITLE, en.SEO.STATS.TITLE);
const expectAccountPage = (page: Page) =>
	expectPage(page, en.PAGES.ACCOUNT.TITLE, en.SEO.ACCOUNT.TITLE);
const expectNotFoundPage = (page: Page) =>
	expectPage(page, en.PAGES.NOT_FOUND.TITLE, en.SEO.NOT_FOUND.TITLE);
const expectPrivacyPage = (page: Page) =>
	expectPage(page, en.PAGES.PRIVACY.TITLE, en.SEO.PRIVACY.TITLE);

for (const { name, viewport } of SIZES) {
	test.describe(`at ${name} size`, () => {
		test.use({ viewport });

		/**
		 * Follows the account link: the brand row's icon, at the right of
		 * both versions of it (on a phone since 0.7.1: it was in the menu).
		 *
		 * @param page - The test's page.
		 * @param label - The link's name: "Account" signed in, "Log In" if not.
		 */
		async function followAccountLink(page: Page, label: string) {
			await page.getByRole('banner').getByRole('link', { name: label }).click();
		}

		test('each page opens from its own address', async ({ page }) => {
			await stubSignedInVisitor(page);

			await page.goto('/');
			await expectHomePage(page);

			await page.goto('/browse/');
			await expectBrowsePage(page);

			await page.goto('/stats');
			await expectStatsPage(page);

			await page.goto('/account');
			await expectAccountPage(page);

			await page.goto('/no-such-page');
			await expectNotFoundPage(page);
		});

		test('links lead from page to page, and Back retraces them', async ({
			page,
		}) => {
			await stubSignedInVisitor(page);
			await page.goto('/');

			await followAccountLink(page, 'Account');
			await expect(page).toHaveURL('/account');
			await expectAccountPage(page);

			// the sections, in the menu at every size
			await followSection(page, en.NAVIGATION.BROWSE);
			await expect(page).toHaveURL('/browse/');
			await expectBrowsePage(page);

			// signed in, so Stats is in the menu (plan 7.2e)
			await followSection(page, en.NAVIGATION.STATS);
			await expect(page).toHaveURL('/stats');
			await expectStatsPage(page);

			await followSection(page, en.NAVIGATION.TYPE);
			await expect(page).toHaveURL(homeAddress());
			await expectHomePage(page);

			await page.goBack();
			await expect(page).toHaveURL('/stats');
			await expectStatsPage(page);

			await page.goBack();
			await expect(page).toHaveURL('/browse/');
			await expectBrowsePage(page);

			await page.goBack();
			await expect(page).toHaveURL('/account');
			await expectAccountPage(page);

			await page.goBack();
			await expect(page).toHaveURL(homeAddress());
			await expectHomePage(page);
		});

		test('the account link sends a signed-out visitor to the login address', async ({
			page,
		}) => {
			await page.goto('/');

			await followAccountLink(page, 'Log In');

			// only the address: the login page itself comes with the auth pages
			await expect(page).toHaveURL('/login');
		});

		test('an unknown address shows the not-found page, with a way home', async ({
			page,
		}) => {
			await page.goto('/no-such-page');
			await expectNotFoundPage(page);

			await page.getByRole('link', { name: en.PAGES.NOT_FOUND.HOME }).click();

			await expect(page).toHaveURL(homeAddress());
			await expectHomePage(page);
		});

		test("the footer's Privacy link opens the privacy page", async ({
			page,
		}) => {
			await page.goto('/');

			await page
				.getByRole('contentinfo')
				.getByRole('link', { name: en.FOOTER.PRIVACY })
				.click();

			await expect(page).toHaveURL('/privacy');
			await expectPrivacyPage(page);
		});

		test("from the French home page, the Browse link opens Browse's French address (plan 4.6, CK)", async ({
			page,
		}) => {
			await page.goto('/fr/');

			await followSection(page, fr.NAVIGATION.BROWSE, fr);

			await expect(page).toHaveURL('/fr/browse/');
			await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
			await expect(
				page.getByRole('heading', { level: 1, name: fr.SEO.BROWSE.TITLE })
			).toBeVisible();
			await expect(page).toHaveTitle(tabTitle(fr.SEO.BROWSE.TITLE));
		});
	});
}

// The menu (`MobileMenu`) holds the pages since 0.7.1 (owner), its button
// at the left of the brand row at every width: Stats only once signed in
// (plan 7.2e). The header shows no page link at all.
for (const { name, viewport } of SIZES) {
	test.describe(`the menu at ${name} size`, () => {
		test.use({ viewport });

		test('the language and style rows: each option a Tab stop with its whole ring, the options at the right; a language chosen by keyboard keeps focus (12.8; owner: the ring cut to its sides, F8: focus fell to the page)', async ({
			page,
		}) => {
			const tab = await findTabKey(page);
			await page.goto('/privacy');
			await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
			const menu = await openMenu(page);
			const languages = menu.getByRole('group', { name: en.COMMON.LANGUAGE });
			const styles = menu.getByRole('group', { name: en.THEME.STYLE });

			// every option drawn whole: no box around it cuts its focus ring
			for (const option of [
				...(await languages.getByRole('button').all()),
				...(await styles.getByRole('button').all()),
			]) {
				await option.focus();
				expect(await ringClippedBy(option)).toBeNull();
			}

			// the options at the row's right end, the name on its left, as the
			// typing settings' options are (owner, 12.8: "aligned to the right
			// like how the type settings align their options so its consistent
			// throughout the site"): both rows' tracks end at the same place
			// measured once the panel is still, both rows in one frame: on a
			// phone the whole panel slides in
			await expect(menu).not.toHaveAttribute('data-starting-style');
			await expect
				.poll(() =>
					menu.evaluate(
						(panel) => panel.getAnimations({ subtree: true }).length
					)
				)
				.toBe(0);
			const ends = await menu.evaluate((panel) =>
				[...panel.querySelectorAll('[role="group"]')].map((group) => {
					const track = group.lastElementChild!.getBoundingClientRect();
					const box = group.getBoundingClientRect();
					const pad = parseFloat(getComputedStyle(group).paddingRight);
					return { track: track.right, row: box.right - pad };
				})
			);
			expect(ends).toHaveLength(2);
			for (const end of ends) expect(end.track).toBeCloseTo(end.row, 0);
			expect(ends[0].track).toBeCloseTo(ends[1].track, 0);

			// by keyboard, from English to Français, then Enter
			await languages.getByRole('button', { name: 'English' }).focus();
			await page.keyboard.press(tab);
			// the dialog by its role: its name is French after the switch
			const french = page
				.getByRole('dialog')
				.getByRole('button', { name: 'Français' });
			await expect(french).toBeFocused();
			await page.keyboard.press('Enter');

			await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
			await expect(french).toHaveAttribute('aria-pressed', 'true');
			// still there a moment later: an inert list took it away in 300 ms
			await page.waitForTimeout(500);
			await expect(french).toBeFocused();

			// and on a page with an address per language, where the switch
			// moves to the French address too (the typing page's, back in
			// English first: its address decides)
			await page.goto('/?kind=practice&id=1');
			const homeMenu = await openMenu(page);
			await homeMenu
				.getByRole('group', { name: en.COMMON.LANGUAGE })
				.getByRole('button', { name: 'English' })
				.focus();
			await page.keyboard.press(tab);
			await page.keyboard.press('Enter');
			await expect(page).toHaveURL(/\/fr\/\?kind=practice&id=1$/);
			await page.waitForTimeout(500);
			await expect(french).toBeFocused();
		});

		test('the header has no page links of its own', async ({ page }) => {
			await stubSignedInVisitor(page);
			await page.goto('/');
			await expect(page.getByRole('banner')).toBeVisible();

			for (const section of [
				en.NAVIGATION.TYPE,
				en.NAVIGATION.BROWSE,
				en.NAVIGATION.STATS,
			]) {
				await expect(
					// exact: the wordmark's name (the app's) holds "Type"
					page
						.getByRole('banner')
						.getByRole('link', { name: section, exact: true })
				).toHaveCount(0);
			}
			await expect(
				page.getByRole('banner').getByRole('navigation')
			).toHaveCount(0);
		});

		test('signed out, it lists Type and Browse, not Stats', async ({
			page,
		}) => {
			await page.goto('/');

			const menu = await openMenu(page);

			await expect(
				menu.getByRole('link', { name: en.NAVIGATION.BROWSE })
			).toBeVisible();
			await expect(
				menu.getByRole('link', { name: en.NAVIGATION.STATS })
			).toHaveCount(0);
		});

		test('signed in, it lists Stats too, and its link opens the page', async ({
			page,
		}) => {
			await stubSignedInVisitor(page);
			await page.goto('/');

			const menu = await openMenu(page);
			await expect(
				menu.getByRole('link', { name: en.NAVIGATION.BROWSE })
			).toBeVisible();
			await menu.getByRole('link', { name: en.NAVIGATION.STATS }).click();

			await expect(page).toHaveURL('/stats');
			await expectStatsPage(page);
			// the menu closes on any navigation
			await expect(menu).toBeHidden();
		});

		test('it marks the current page, on Browse', async ({ page }) => {
			await page.goto('/browse/');
			await expectBrowsePage(page);

			const menu = await openMenu(page);

			await expect(
				menu.getByRole('link', { name: en.NAVIGATION.BROWSE })
			).toHaveAttribute('aria-current', 'page');
			await expect(
				menu.getByRole('link', { name: en.NAVIGATION.TYPE })
			).not.toHaveAttribute('aria-current');
		});
	});
}

/**
 * Where the brand row's controls are drawn: the menu button, the wordmark
 * and the account link, at the size the test set.
 *
 * @param page - The test's page, on a page of the app.
 * @returns Their boxes.
 */
async function brandRow(page: Page) {
	const banner = page.getByRole('banner');
	const [menu, wordmark, account] = await Promise.all([
		banner.getByRole('button', { name: en.NAVIGATION.MENU }).boundingBox(),
		banner.getByRole('link', { name: SITE_NAME }).boundingBox(),
		banner.getByRole('link', { name: 'Log In' }).boundingBox(),
	]);
	return { menu: menu!, wordmark: wordmark!, account: account! };
}

/** A box's vertical middle. */
const middle = (box: { y: number; height: number }) => box.y + box.height / 2;

/**
 * Checks the menu's top row: its close button at the panel's left, inside
 * its 16 px padding, where the menu button was (owner, 12.5j-1: 1a), the
 * theme toggle at the row's other end.
 *
 * @param menu - The open menu.
 */
async function expectCloseFirst(menu: Locator) {
	// once it's still: the panel slides in (200 ms), and two boxes read
	// during the slide are from two moments (language.spec.ts's way)
	await expect(menu).not.toHaveAttribute('data-starting-style');
	await expect
		.poll(() =>
			menu.evaluate((panel) => panel.getAnimations({ subtree: true }).length)
		)
		.toBe(0);
	const panel = (await menu.boundingBox())!;
	const close = (await menu
		.getByRole('button', { name: en.COMMON.CLOSE })
		.boundingBox())!;
	const theme = (await menu
		.getByRole('button', { name: en.THEME.SWITCH_TO_DARK })
		.boundingBox())!;
	expect(Math.round(close.x - panel.x)).toBe(16);
	// at the row's other end: 16 px in, with the edge line's 1 px from md
	const themeGap = panel.x + panel.width - (theme.x + theme.width);
	expect(themeGap).toBeGreaterThanOrEqual(16);
	expect(themeGap).toBeLessThanOrEqual(17.5);
}

test.describe('the menu button and panel', () => {
	test('on a desktop the button starts the brand row, the lines alone, and the panel is at the left edge, its close button first (owner, 0.7.1, 12.5j-1)', async ({
		page,
	}) => {
		await page.setViewportSize({ width: 1280, height: 720 });
		await page.goto('/');
		const button = page
			.getByRole('banner')
			.getByRole('button', { name: en.NAVIGATION.MENU });

		// at the row's left end, where the house icon was (16 px in, as on a
		// phone), as large as the account icon and on its line, its name for
		// screen readers only (owner: "users know enough what the icon means")
		const { menu: box, account } = await brandRow(page);
		expect(Math.round(box.x)).toBe(16);
		expect(Math.round(box.width)).toBe(Math.round(account.width));
		expect(Math.abs(middle(box) - middle(account))).toBeLessThan(2);
		await expect(button.getByText(en.NAVIGATION.MENU)).toHaveClass(/sr-only/);

		await button.click();
		const menu = page.getByRole('dialog', {
			name: en.NAVIGATION.MENU_LABEL,
		});
		await expect(menu).toBeVisible();
		// the Sheet's own side panel: 24rem wide at the left, under the
		// button (owner, 12.5j-1: "it should come from left side not right
		// side"), its edge line on its right
		await expect
			.poll(async () => {
				const panel = await menu.boundingBox();
				return [Math.round(panel!.x), Math.round(panel!.width)];
			})
			.toEqual([0, 384]);
		await expect(menu).toHaveCSS('border-right-width', '1px');
		await expect(menu).toHaveCSS('border-left-width', '0px');
		await expectCloseFirst(menu);
	});

	test('on a phone the button starts the brand row, the lines alone, the account icon ends it, and the panel takes the screen', async ({
		page,
	}) => {
		await page.setViewportSize({ width: 375, height: 812 });
		await page.goto('/');
		const button = page
			.getByRole('banner')
			.getByRole('button', { name: en.NAVIGATION.MENU });

		// the button at the left end, the account icon at the right (owner,
		// 0.7.1), on one line, and the wordmark still in the middle: both
		// ends are 24 px
		const { menu: box, wordmark, account } = await brandRow(page);
		expect(Math.round(box.x)).toBe(16);
		expect(Math.round(account.x + account.width)).toBe(375 - 16);
		expect(Math.abs(middle(box) - middle(account))).toBeLessThan(2);
		expect(Math.abs(wordmark.x + wordmark.width / 2 - 375 / 2)).toBeLessThan(1);
		await expect(button.getByText(en.NAVIGATION.MENU)).toHaveClass(/sr-only/);

		await button.click();
		const menu = page.getByRole('dialog', {
			name: en.NAVIGATION.MENU_LABEL,
		});
		await expect
			.poll(async () => Math.round((await menu.boundingBox())!.width))
			.toBe(375);
		// the whole screen: a side panel's edge line would show down its
		// right
		await expect(menu).toHaveCSS('border-right-width', '0px');
		await expect(menu).toHaveCSS('border-left-width', '0px');
		await expectCloseFirst(menu);
	});

	test('it stays open when the window widens past md, as the side panel, and focus goes back to the button shown', async ({
		page,
	}) => {
		await page.setViewportSize({ width: 375, height: 812 });
		await page.goto('/');
		const menu = await openMenu(page);

		await page.setViewportSize({ width: 1280, height: 812 });

		await expect(menu).toBeVisible();
		await expect
			.poll(async () => Math.round((await menu.boundingBox())!.width))
			.toBe(384);
		// Escape, not a click: WebKit moves focus differently after a click
		await page.keyboard.press('Escape');
		await expect(menu).toBeHidden();
		// the desktop row's button: the phone row's is hidden at this width
		await expect(
			page.getByRole('banner').getByRole('button', { name: en.NAVIGATION.MENU })
		).toBeFocused();
	});
});

/**
 * Measures the footer's row: the middle (the copyright and Privacy, from
 * the copyright's left to Privacy's right) and the social links.
 *
 * @param page - The test's page, on a page of the app.
 * @param language - The page's language, which names Privacy.
 * @returns The boxes of the footer, the middle and the links, and the
 *   middle's and the footer's centres.
 */
async function footerRow(page: Page, language: typeof en = en) {
	const footer = page.getByRole('contentinfo');
	const links = footer.getByRole('link');
	const [box, copyright, privacy, first, last] = await Promise.all([
		footer.boundingBox(),
		footer.getByRole('link', { name: PARENT_SITE.name }).boundingBox(),
		footer.getByRole('link', { name: language.FOOTER.PRIVACY }).boundingBox(),
		// the social links come after the middle's two
		links.nth(2).boundingBox(),
		links.last().boundingBox(),
	]);
	const middle = {
		left: copyright!.x,
		right: privacy!.x + privacy!.width,
		top: Math.min(copyright!.y, privacy!.y),
		bottom: Math.max(
			copyright!.y + copyright!.height,
			privacy!.y + privacy!.height
		),
	};
	const icons = {
		left: first!.x,
		right: last!.x + last!.width,
		top: first!.y,
		bottom: first!.y + first!.height,
	};
	return {
		footer: box!,
		middle,
		icons,
		centre: (middle.left + middle.right) / 2,
		footerCentre: box!.x + box!.width / 2,
	};
}

test.describe('the footer (owner, 12.5j-3: 1a, 2a, 3)', () => {
	// the app a column as tall as the window, <main> the room between the
	// header and the footer (owner, 12.5j-4: 1a, every page)
	for (const viewport of [
		{ width: 1280, height: 900 },
		{ width: 375, height: 667 },
	]) {
		test(`on a short page, at ${viewport.width} px, it is at the window's bottom, 24 px under <main> (12.5j-4: 1a)`, async ({
			page,
		}) => {
			await page.setViewportSize(viewport);
			await page.goto('/login');
			await expect(
				page.getByRole('heading', { level: 1, name: en.PAGES.LOGIN.TITLE })
			).toBeVisible();

			const footer = page.getByRole('contentinfo');
			const box = await footer.boundingBox();
			expect(box!.y + box!.height).toBeCloseTo(viewport.height, 0);
			expect(await spaceBetween(page.getByRole('main'), footer)).toBe(24);
		});
	}

	test('on a long page it follows the page, 24 px under <main>, below the window (12.5j-4)', async ({
		page,
	}) => {
		await page.setViewportSize({ width: 1280, height: 800 });
		await page.goto('/privacy');
		await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

		const footer = page.getByRole('contentinfo');
		expect((await footer.boundingBox())!.y).toBeGreaterThan(800);
		expect(await spaceBetween(page.getByRole('main'), footer)).toBe(24);
	});

	test('from 640 px one row: the copyright and Privacy in the middle, the social links at the right edge', async ({
		page,
	}) => {
		await page.setViewportSize({ width: 1280, height: 800 });
		await page.goto('/privacy');

		const { footer, middle, icons, centre, footerCentre } =
			await footerRow(page);
		expect(Math.abs(centre - footerCentre)).toBeLessThanOrEqual(1);
		// the page's 16 px gutter
		expect(icons.right).toBeCloseTo(footer.x + footer.width - 16, 0);
		// one row: the links' middle on the middle's
		expect(
			Math.abs(
				(icons.top + icons.bottom) / 2 - (middle.top + middle.bottom) / 2
			)
		).toBeLessThanOrEqual(1);
	});

	test('below 640 px two centred lines, the social links under the copyright and Privacy', async ({
		page,
	}) => {
		await page.setViewportSize({ width: 375, height: 812 });
		await page.goto('/privacy');

		const { middle, icons, centre, footerCentre } = await footerRow(page);
		expect(Math.abs(centre - footerCentre)).toBeLessThanOrEqual(1);
		expect(
			Math.abs((icons.left + icons.right) / 2 - footerCentre)
		).toBeLessThanOrEqual(1);
		expect(icons.top).toBeGreaterThanOrEqual(middle.bottom);
	});

	test('at 640 px, its widest (French, Modern), the row keeps the links clear of the middle', async ({
		page,
	}) => {
		await page.addInitScript(
			([settingKey, languageKey]) => {
				localStorage.setItem(
					settingKey,
					JSON.stringify({ themeMode: 'light', visualStyle: 'modern' })
				);
				localStorage.setItem(languageKey, 'fr');
			},
			[APP_SETTING, UI_LANGUAGE]
		);
		await page.setViewportSize({ width: 640, height: 800 });
		await page.goto('/privacy');
		await expect(page.locator('html')).toHaveAttribute('lang', 'fr');

		const { middle, icons, centre, footerCentre } = await footerRow(page, fr);
		expect(Math.abs(centre - footerCentre)).toBeLessThanOrEqual(1);
		expect(icons.left - middle.right).toBeGreaterThanOrEqual(16);
		expect(icons.top).toBeLessThan(middle.bottom);
	});
});
