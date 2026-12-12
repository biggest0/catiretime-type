import { expect, test } from '@playwright/test';

import en from '../src/i18n/en/common.json' with { type: 'json' };
import {
	giveSessionHint,
	stubAnonymousVisitor,
	stubLogin,
	stubResendVerification,
	stubVerifyEmail,
	TEST_USER,
} from './support/stubApi';

// The page the verification email's link opens, in the built app, against
// the fake backend.

/** The address the emailed link opens. */
const LINK = '/account/verification?token=t0ken';

test.beforeEach(async ({ page }) => {
	await stubAnonymousVisitor(page);
});

test('the emailed link verifies the email, and a reload still says so', async ({
	page,
}) => {
	const tokens = await stubVerifyEmail(page);
	await page.goto(LINK);

	const verified = page.getByRole('heading', {
		level: 1,
		name: en.PAGES.VERIFY_EMAIL.SUCCESS_TITLE,
	});
	await expect(verified).toBeVisible();
	await expect(page.getByRole('status')).toHaveText(en.AUTH.VERIFY_SUCCESS);
	await expect(
		page.getByRole('main').getByRole('link', { name: en.AUTH.VERIFY_GO_HOME })
	).toBeVisible();
	await expect(
		page
			.getByRole('main')
			.getByRole('link', { name: en.AUTH.VERIFY_GO_TO_ACCOUNT })
	).toBeVisible();

	// the fake backend refuses a used token, as the real one does: the tab
	// remembers it worked instead of sending it again
	await page.reload();

	await expect(verified).toBeVisible();
	expect(tokens()).toEqual(['t0ken']);
});

test("then a signed-in visitor's account page no longer says not verified (owner BL1)", async ({
	page,
}) => {
	const tokens = await stubVerifyEmail(page);
	// the session check answers as the backend would at that moment: not
	// verified until the link has been checked
	let sessionChecks = 0;
	await giveSessionHint(page);
	await page.route('**/auth/user/refresh', (route) => {
		sessionChecks += 1;
		const user = { ...TEST_USER, email_verified: tokens().length > 0 };
		return route.fulfill({ status: 200, json: { user } });
	});
	await page.goto(LINK);
	const main = page.getByRole('main');
	await expect(page.getByRole('status')).toHaveText(en.AUTH.VERIFY_SUCCESS);

	await main.getByRole('link', { name: en.AUTH.VERIFY_GO_TO_ACCOUNT }).click();

	await expect(
		main.getByRole('heading', { level: 1, name: en.PAGES.ACCOUNT.TITLE })
	).toBeVisible();
	await expect(main.getByText(TEST_USER.email)).toBeVisible();
	await expect(main.getByText(en.AUTH.EMAIL_NOT_VERIFIED)).toBeHidden();
	// the startup check, then the one asked for after the link worked
	expect(sessionChecks).toBe(2);
});

test('a refused link offers a login that comes back, then a new link (owner AW1)', async ({
	page,
}) => {
	await stubVerifyEmail(page, {
		status: 401,
		error: 'Invalid or expired verification token',
		code: 'VERIFICATION_TOKEN_INVALID',
	});
	await stubLogin(page);
	const resendCalls = await stubResendVerification(page);
	await page.goto(LINK);

	await expect(page.getByRole('alert')).toHaveText(en.AUTH.VERIFY_FAILED);
	await page.getByRole('main').getByRole('link', { name: 'Log In' }).click();

	// wait for the login page before typing (the old page stays until then)
	await expect(
		page.getByRole('heading', { level: 1, name: en.PAGES.LOGIN.TITLE })
	).toBeVisible();
	await page.getByLabel('Email').fill(TEST_USER.email);
	await page.getByLabel('Password').fill('a password');
	await page.getByRole('button', { name: 'Log In' }).click();

	// back on this page, signed in: the new link can be sent
	await expect(page).toHaveURL('/account/verification');
	const resend = page.getByRole('button', { name: en.AUTH.VERIFY_RESEND });
	await resend.click();
	// the resend button's own status line (the page's is empty here)
	await expect(
		page.getByRole('status').filter({ hasText: en.AUTH.VERIFY_RESEND_SUCCESS })
	).toBeVisible();
	expect(resendCalls()).toBe(1);
});
