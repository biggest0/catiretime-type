import { expect, test } from '@playwright/test';

import en from '../src/i18n/en/common.json' with { type: 'json' };
import { stubAnonymousVisitor, stubLogin, TEST_USER } from './support/stubApi';

// The Stats page and its section link, for signed-in visitors only (plan
// 7.2e), in the built app, against the fake backend.

test.beforeEach(async ({ page }) => {
	await stubAnonymousVisitor(page);
});

test('signed out, there is no Stats link, and the page leads to log in, then back to it', async ({
	page,
}) => {
	await stubLogin(page);
	await page.goto('/');
	// the pages are in the menu (0.7.1)
	const menuButton = page
		.getByRole('banner')
		.getByRole('button', { name: en.NAVIGATION.MENU });
	const sections = page.getByRole('dialog').getByRole('navigation');
	await menuButton.click();
	await expect(
		sections.getByRole('link', { name: en.NAVIGATION.TYPE })
	).toBeVisible();
	await expect(
		sections.getByRole('link', { name: en.NAVIGATION.STATS })
	).toHaveCount(0);
	await page.keyboard.press('Escape');

	await page.goto('/stats');

	await expect(
		page.getByRole('heading', { level: 1, name: en.PAGES.LOGIN.TITLE })
	).toBeVisible();
	await expect(page).toHaveURL('/login');
	await page.getByLabel('Email').fill(TEST_USER.email);
	await page.getByLabel('Password').fill('a password');
	await page.getByRole('button', { name: 'Log In' }).click();

	await expect(page).toHaveURL('/stats');
	await expect(
		page.getByRole('heading', { level: 1, name: en.SEO.STATS.TITLE })
	).toBeVisible();
	// signed in now: the link is there, marked as the current page
	await menuButton.click();
	await expect(
		sections.getByRole('link', { name: en.NAVIGATION.STATS })
	).toHaveAttribute('aria-current', 'page');
});
