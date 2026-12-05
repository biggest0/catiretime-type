import { expect, test, type Page } from '@playwright/test';

import { APP_SETTING, UI_LANGUAGE } from '../src/constants/keys';
import { SITE_NAME } from '../src/constants/site';
import fr from '../src/i18n/fr/common.json' with { type: 'json' };
import {
	stubAnonymousVisitor,
	stubResendVerification,
	stubSignedInVisitor,
} from './support/stubApi';

// index.html starts as <html lang="en">. The French test proves that main.tsx
// loads i18n and that i18n catches the language it picks at startup; the
// German one, that a language the app doesn't support never reaches the page.
// The next pick a language in the app, from the header and from the phone's
// menu. The last check that French labels fit their buttons on the
// narrowest screen.

test.beforeEach(async ({ page }) => {
	await stubAnonymousVisitor(page);
});

/**
 * Checks the home page is in French: the page's language, which screen
 * readers pronounce it by, then the header, the page and the tab's title.
 *
 * @param page - The test's page, on the home page.
 */
async function expectFrenchHomePage(page: Page) {
	await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
	await expect(
		page.getByRole('navigation').getByRole('link', { name: fr.NAVIGATION.HOME })
	).toBeVisible();
	await expect(
		page.getByRole('heading', { level: 1, name: fr.SEO.HOME.TITLE })
	).toBeVisible();
	await expect(page).toHaveTitle(`${fr.SEO.HOME.TITLE} | ${SITE_NAME}`);
}

test.describe('with a French (Canada) browser', () => {
	test.use({ locale: 'fr-CA' });

	test('the page language becomes French', async ({ page }) => {
		await page.goto('/');

		await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
	});
});

test.describe('with a browser language the app does not support', () => {
	test.use({ locale: 'de-DE' });

	test('the page language falls back to English', async ({ page }) => {
		await page.goto('/');

		await expect(page.locator('html')).toHaveAttribute('lang', 'en');
	});
});

test('a language picked in one tab reaches the other tabs', async ({
	context,
	page,
}) => {
	const otherTab = await context.newPage();
	await stubAnonymousVisitor(otherTab);
	await page.goto('/');
	await otherTab.goto('/');
	await expect(otherTab.locator('html')).toHaveAttribute('lang', 'en');

	await page.getByRole('button', { name: 'Language' }).click();
	await page.getByRole('menuitemradio', { name: /Français/ }).click();

	await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
	// the browser tells the other tab that the saved language changed
	await expect(otherTab.locator('html')).toHaveAttribute('lang', 'fr');
});

test('a language picked in the header translates the page and is kept', async ({
	page,
}) => {
	await page.goto('/');

	await page.getByRole('button', { name: 'Language' }).click();
	await page.getByRole('menuitemradio', { name: /Français/ }).click();

	// in place: no reload, the same address
	await expectFrenchHomePage(page);

	// the choice is saved: the next visit starts in French
	await page.reload();
	await expectFrenchHomePage(page);
});

test("the phone menu's language row translates the page, menu included", async ({
	page,
}) => {
	await page.setViewportSize({ width: 375, height: 812 });
	await page.goto('/');
	await page.getByRole('button', { name: 'Toggle menu' }).click();
	const menu = page.getByRole('dialog');

	// "Language" unfolds the languages beside it
	await menu.getByRole('button', { name: 'Language' }).click();
	await menu.getByRole('button', { name: 'Français' }).click();

	await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
	// the menu stays open, now in French
	await expect(
		menu.getByRole('link', { name: fr.NAVIGATION.HOME })
	).toBeVisible();
	await expect(
		menu.getByRole('button', { name: fr.COMMON.LANGUAGE })
	).toBeVisible();
});

/** The narrowest screen a page must work on (WCAG 1.4.10, reflow). */
const NARROWEST = 320;

// Buttons never wrap their label, and Classic sets it in capitals with wide
// letter spacing: French, longer than English, is the tightest case (BZ:
// "Renvoyer le courriel de vérification" was cut off at both ends). Each page
// is measured as it opens, and again in a state that shows a longer label.
for (const [path, signedIn, state] of [
	['/login', false, 'open'],
	['/register', false, 'open'],
	['/reset-password', false, 'open'],
	['/reset-password/token123', false, 'open'],
	// not verified yet: the page shows the resend button
	['/account', true, 'open'],
	// the same button counting down, in words ("Renvoyer dans 30 secondes":
	// CD), the longest label it shows
	['/account', true, 'countingDown'],
	// the new password on its way ("Réinitialisation en cours...": CF), the
	// longest busy label
	['/reset-password/token123', false, 'busy'],
] as const) {
	const when = {
		open: ' (BZ)',
		countingDown: ', counting down (CD)',
		busy: ', busy (CF)',
	}[state];
	test(`French button labels fit at ${NARROWEST} px in Classic: ${path}${when}`, async ({
		page,
	}) => {
		if (signedIn) await stubSignedInVisitor(page, false);
		if (state === 'countingDown') await stubResendVerification(page);
		// never answered, so the button stays busy
		if (state === 'busy') {
			await page.route('**/auth/user/reset-password', () => {});
		}
		await page.addInitScript(
			([languageKey, settingKey]) => {
				localStorage.setItem(languageKey, 'fr');
				localStorage.setItem(
					settingKey,
					JSON.stringify({ themeMode: 'light', visualStyle: 'classic' })
				);
			},
			[UI_LANGUAGE, APP_SETTING]
		);
		await page.setViewportSize({ width: NARROWEST, height: 760 });
		await page.goto(path);
		await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
		// measured in the page's own fonts: the fallbacks have other widths
		await page.evaluate(() => document.fonts.ready);
		if (state === 'countingDown') {
			await page.getByRole('button', { name: fr.AUTH.VERIFY_RESEND }).click();
			await expect(
				page.getByRole('button', {
					name: fr.AUTH.VERIFY_RESEND_IN_other.split('{{')[0],
				})
			).toBeVisible();
		}
		if (state === 'busy') {
			await page
				.getByLabel(fr.AUTH.NEW_PASSWORD, { exact: true })
				.fill('Abcdefg1');
			await page.getByLabel(fr.AUTH.CONFIRM_NEW_PASSWORD).fill('Abcdefg1');
			await page.getByRole('button', { name: fr.AUTH.RESET_PASSWORD }).click();
			await expect(
				page.getByRole('button', { name: fr.AUTH.RESETTING_PASSWORD })
			).toBeVisible();
		}

		// each button or link whose text runs past its own box
		const cutOff = await page.getByRole('main').evaluate((main) =>
			[...main.querySelectorAll('button, a')].flatMap((control) => {
				const text = document.createRange();
				text.selectNodeContents(control);
				const drawn = text.getBoundingClientRect();
				const box = control.getBoundingClientRect();
				return drawn.left < box.left - 1 || drawn.right > box.right + 1
					? [
							`"${control.textContent}": ${Math.round(drawn.width)} px in ${Math.round(box.width)}`,
						]
					: [];
			})
		);

		expect(cutOff).toEqual([]);
	});
}
