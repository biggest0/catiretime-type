import { expect, test } from '@playwright/test';

import en from '../src/i18n/en/common.json' with { type: 'json' };
import {
	stubAnonymousVisitor,
	stubLogin,
	stubLogout,
	stubResendVerification,
	stubSignedInVisitor,
	TEST_USER,
} from './support/stubApi';

// The account page and its guard, in the built app, against the fake
// backend.

test.beforeEach(async ({ page }) => {
	await stubAnonymousVisitor(page);
});

test('a signed-in visitor sees their email, logs out and lands on the home page (owner BF1, BG1)', async ({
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

test('a signed-out visitor who opens the account page logs in and comes back to it', async ({
	page,
}) => {
	await stubLogin(page);
	await page.goto('/account');

	await expect(
		page.getByRole('heading', { level: 1, name: en.PAGES.LOGIN.TITLE })
	).toBeVisible();
	await expect(page).toHaveURL('/login');
	await page.getByLabel('Email').fill(TEST_USER.email);
	await page.getByLabel('Password').fill('a password');
	await page.getByRole('button', { name: 'Log In' }).click();

	await expect(page).toHaveURL('/account');
	await expect(page.getByRole('main').getByText(TEST_USER.email)).toBeVisible();
});

test('an unverified email says so, and a new link can be sent from here (owner BE1)', async ({
	page,
}) => {
	await stubSignedInVisitor(page, false);
	const resendCalls = await stubResendVerification(page);
	await page.goto('/account');
	const main = page.getByRole('main');
	await expect(main.getByText(TEST_USER.email)).toBeVisible();
	await expect(main.getByText(en.AUTH.EMAIL_NOT_VERIFIED)).toBeVisible();

	await main.getByRole('button', { name: en.AUTH.VERIFY_RESEND }).click();

	await expect(
		main.getByRole('status').filter({ hasText: en.AUTH.VERIFY_RESEND_SUCCESS })
	).toBeVisible();
	expect(resendCalls()).toBe(1);
});
