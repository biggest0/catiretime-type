import { expect, test } from '@playwright/test';

import en from '../src/i18n/en/common.json' with { type: 'json' };
import {
	stubAnonymousVisitor,
	stubLogout,
	stubResetPassword,
	stubSignedInVisitor,
} from './support/stubApi';

// The page the password-reset email's link opens, in the built app, against
// the fake backend.

/** The address the emailed link opens. */
const LINK = '/reset-password/t0ken';

/** A password that meets every rule. */
const GOOD = 'Abcdefg1';

test.beforeEach(async ({ page }) => {
	await stubAnonymousVisitor(page);
});

test('a new password is set, and a visitor signed in here is signed out (owners BA1, BB1)', async ({
	page,
}) => {
	await stubSignedInVisitor(page);
	const requests = await stubResetPassword(page);
	const logoutCalls = await stubLogout(page);
	await page.goto(LINK);
	const header = page.getByRole('banner');
	await expect(header.getByRole('link', { name: 'Account' })).toBeVisible();

	await page.getByLabel(en.AUTH.NEW_PASSWORD, { exact: true }).fill(GOOD);
	await page.getByLabel(en.AUTH.CONFIRM_NEW_PASSWORD).fill(GOOD);
	await page.getByRole('button', { name: en.AUTH.RESET_PASSWORD }).click();

	await expect(
		page.getByRole('heading', {
			level: 1,
			name: en.PAGES.NEW_PASSWORD.SUCCESS_TITLE,
		})
	).toBeVisible();
	expect(requests()).toEqual([{ token: 't0ken', newPassword: GOOD }]);
	// signed out here too: the header offers the login page again
	await expect(header.getByRole('link', { name: 'Log In' })).toBeVisible();
	expect(logoutCalls()).toBe(1);

	await page
		.getByRole('main')
		.getByRole('link', { name: en.AUTH.RESET_GO_TO_LOGIN })
		.click();
	await expect(page).toHaveURL('/login');
});

test('a refused link says so and leads to asking for a new one', async ({
	page,
}) => {
	await stubResetPassword(page, {
		status: 401,
		error: 'Invalid or expired reset token',
		code: 'RESET_TOKEN_INVALID',
	});
	await page.goto(LINK);

	await page.getByLabel(en.AUTH.NEW_PASSWORD, { exact: true }).fill(GOOD);
	await page.getByLabel(en.AUTH.CONFIRM_NEW_PASSWORD).fill(GOOD);
	await page.getByRole('button', { name: en.AUTH.RESET_PASSWORD }).click();

	await expect(page.getByRole('alert')).toHaveText(en.AUTH.RESET_TOKEN_INVALID);
	await page.getByRole('link', { name: en.AUTH.REQUEST_NEW_LINK }).click();
	await expect(
		page.getByRole('heading', {
			level: 1,
			name: en.PAGES.RESET_PASSWORD.TITLE,
		})
	).toBeVisible();
});
