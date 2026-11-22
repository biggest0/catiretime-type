import { expect, test } from '@playwright/test';

import en from '../src/i18n/en/common.json' with { type: 'json' };
import {
	stubAnonymousVisitor,
	stubLogout,
	stubSignedInVisitor,
	TEST_USER,
} from './support/stubApi';

// The account page, in the built app, against the fake backend.

test.beforeEach(async ({ page }) => {
	await stubAnonymousVisitor(page);
});

test('a signed-in visitor sees their email, logs out and lands on the home page (owner BF1)', async ({
	page,
}) => {
	await stubSignedInVisitor(page);
	const logoutCalls = await stubLogout(page);
	await page.goto('/');
	const header = page.getByRole('banner');
	await header.getByRole('link', { name: 'Account' }).click();
	await expect(
		page.getByRole('heading', { level: 1, name: en.PAGES.ACCOUNT.TITLE })
	).toBeVisible();
	await expect(page.getByRole('main').getByText(TEST_USER.email)).toBeVisible();

	await page.getByRole('button', { name: en.AUTH.LOGOUT }).click();

	await expect(page).toHaveURL('/');
	await expect(header.getByRole('link', { name: 'Log In' })).toBeVisible();
	expect(logoutCalls()).toBe(1);
	// the home page took the account page's place: Back skips it
	await page.goBack();
	await expect(page).toHaveURL('/');
});
