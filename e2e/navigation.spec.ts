import { expect, test, type Page } from '@playwright/test';

import { SITE_NAME } from '../src/constants/site';
import en from '../src/i18n/en/common.json' with { type: 'json' };
import fr from '../src/i18n/fr/common.json' with { type: 'json' };
import { stubAnonymousVisitor, stubSignedInVisitor } from './support/stubApi';
import { homeAddress } from './support/home';

// Walks the app's pages as a visitor does, in the built app: each page from
// its own address, then from page to page by links and the Back button.
// Every test in the loop runs at a desktop and a phone size, because the
// header's links are in a different place at each; the phone menu's own
// links are tested at the end.

const SIZES = [
	{ name: 'desktop', viewport: { width: 1280, height: 720 }, hasMenu: false },
	// below Tailwind's `md` the header's links are inside the menu
	{ name: 'phone', viewport: { width: 375, height: 812 }, hasMenu: true },
];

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

for (const { name, viewport, hasMenu } of SIZES) {
	test.describe(`at ${name} size`, () => {
		test.use({ viewport });

		/**
		 * Follows the account link: in the header, or on a phone in the menu,
		 * which it opens first.
		 *
		 * @param page - The test's page.
		 * @param label - The link's name: "Account" signed in, "Log In" if not.
		 */
		async function followAccountLink(page: Page, label: string) {
			if (hasMenu) {
				await page.getByRole('button', { name: 'Toggle menu' }).click();
				await page
					.getByRole('dialog')
					.getByRole('link', { name: label })
					.click();
			} else {
				await page
					.getByRole('banner')
					.getByRole('link', { name: label })
					.click();
			}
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

			// the section bar's links, under the header at every size
			const sections = page.getByRole('navigation');
			await sections.getByRole('link', { name: en.NAVIGATION.BROWSE }).click();
			await expect(page).toHaveURL('/browse/');
			await expectBrowsePage(page);

			// signed in, so Stats is in the bar (plan 7.2e)
			await sections.getByRole('link', { name: en.NAVIGATION.STATS }).click();
			await expect(page).toHaveURL('/stats');
			await expectStatsPage(page);

			await sections.getByRole('link', { name: en.NAVIGATION.TYPE }).click();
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

			await page
				.getByRole('navigation')
				.getByRole('link', { name: fr.NAVIGATION.BROWSE })
				.click();

			await expect(page).toHaveURL('/fr/browse/');
			await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
			await expect(
				page.getByRole('heading', { level: 1, name: fr.SEO.BROWSE.TITLE })
			).toBeVisible();
			await expect(page).toHaveTitle(tabTitle(fr.SEO.BROWSE.TITLE));
		});
	});
}

// The phone menu repeats the section bar's links (`NavigationLinks`): Stats
// only once signed in (plan 7.2e).
test.describe('the phone menu', () => {
	test.use({ viewport: { width: 375, height: 812 } });

	/**
	 * Opens the menu.
	 *
	 * @param page - The test's page, on a page of the app.
	 * @returns The menu.
	 */
	async function openMenu(page: Page) {
		await page.getByRole('button', { name: en.NAVIGATION.TOGGLE_MENU }).click();
		const menu = page.getByRole('dialog', { name: en.NAVIGATION.MENU_LABEL });
		await expect(
			menu.getByRole('link', { name: en.NAVIGATION.TYPE })
		).toBeVisible();
		return menu;
	}

	test('signed out, it lists Type and Browse, not Stats', async ({ page }) => {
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
});
