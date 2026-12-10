import { expect, test } from '@playwright/test';

import en from '../src/i18n/en/common.json' with { type: 'json' };
import { APP_ID } from '../src/constants/site';
import { spaceBetween } from './support/layout';
import {
	stubAnonymousVisitor,
	stubForgotPassword,
	TEST_USER,
} from './support/stubApi';

// Asking for a password-reset link, in the built app, against the fake
// backend.

test.beforeEach(async ({ page }) => {
	await stubAnonymousVisitor(page);
});

test('the login page hands its email over, and the link can be asked for again after 30 seconds', async ({
	page,
}) => {
	// the page's own clock, moved on by the test instead of waiting
	await page.clock.install();
	const requests = await stubForgotPassword(page);
	await page.goto('/login');

	await page.getByLabel('Email').fill(TEST_USER.email);
	await page.getByRole('link', { name: en.AUTH.FORGOT_PASSWORD }).click();

	// wait for the new page before reading its field (the old one stays
	// until the new page's file arrives)
	await expect(
		page.getByRole('heading', {
			level: 1,
			name: en.PAGES.RESET_PASSWORD.TITLE,
		})
	).toBeVisible();
	await expect(page.getByLabel('Email')).toHaveValue(TEST_USER.email);
	await page.getByRole('button', { name: en.AUTH.SEND_RESET_LINK }).click();

	await expect(
		page.getByRole('heading', {
			level: 1,
			name: en.PAGES.RESET_PASSWORD.SENT_TITLE,
		})
	).toBeVisible();
	await expect(
		page.getByText(
			en.AUTH.RESET_EMAIL_SENT.replace('{{email}}', TEST_USER.email)
		)
	).toBeVisible();

	const resend = page.getByRole('button', { name: /^Resend/ });
	await expect(resend).toHaveText(
		en.AUTH.RESEND_IN_other.replace('{{count}}', '30')
	);
	await page.clock.fastForward(30_000);
	await resend.click();

	await expect(page.getByRole('status')).toHaveText(en.AUTH.RESET_LINK_RESENT);
	// both requests name the address and this app, so the link opens here
	const expected = { email: TEST_USER.email, app: APP_ID };
	expect(requests()).toEqual([expected, expected]);
});

test("the sent view's empty message line adds no space; with its text, the line keeps its own (owner BN1)", async ({
	page,
}) => {
	await page.clock.install();
	await stubForgotPassword(page);
	await page.goto('/reset-password');
	await page.getByLabel('Email').fill(TEST_USER.email);
	await page.getByRole('button', { name: en.AUTH.SEND_RESET_LINK }).click();
	const main = page.getByRole('main');
	const sentence = main.getByText(
		en.AUTH.RESET_EMAIL_SENT.replace('{{email}}', TEST_USER.email)
	);
	const resend = main.getByRole('button', { name: /^Resend/ });
	const backToLogin = main
		.locator('p')
		.filter({ has: page.getByRole('link', { name: en.AUTH.BACK_TO_LOGIN }) });
	await expect(sentence).toBeVisible();

	// evenly spaced: before, the empty line added 8 px above the button
	const belowResend = await spaceBetween(resend, backToLogin);
	expect(await spaceBetween(sentence, resend)).toBe(belowResend);

	await page.clock.fastForward(30_000);
	await resend.click();
	const resent = main
		.getByRole('status')
		.filter({ hasText: en.AUTH.RESET_LINK_RESENT });
	await expect(resent).toBeVisible();

	expect(await spaceBetween(sentence, resent)).toBe(belowResend);
	expect(await spaceBetween(resent, resend)).toBe(8);
});

test('a refused request says why and keeps the form', async ({ page }) => {
	await stubForgotPassword(page, {
		status: 429,
		error: 'Too many requests',
		code: 'RATE_LIMITED',
	});
	await page.goto('/reset-password');

	await page.getByLabel('Email').fill(TEST_USER.email);
	await page.getByRole('button', { name: en.AUTH.SEND_RESET_LINK }).click();

	await expect(page.getByRole('alert')).toHaveText(en.AUTH.RATE_LIMITED);
	await expect(page.getByLabel('Email')).toHaveValue(TEST_USER.email);
});
