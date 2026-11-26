import { expect, test, type Locator } from '@playwright/test';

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

test("a Log Out the server didn't get says so and stays signed in, until one gets through (owner BM1)", async ({
	page,
}) => {
	await stubSignedInVisitor(page);
	// offline first, then the platform's own 503 while the server wakes,
	// then the server: only that one can end the session
	const answers = ['offline', 'waking', 'server'];
	await page.route('**/auth/user/logout', (route) => {
		const answer = answers.shift();
		if (answer === 'offline') return route.abort('internetdisconnected');
		if (answer === 'waking') {
			return route.fulfill({ status: 503, body: 'Service Unavailable' });
		}
		return route.fulfill({ status: 200, json: { message: 'Logged out' } });
	});
	await page.goto('/account');
	const header = page.getByRole('banner');
	const logOut = page.getByRole('button', { name: en.AUTH.LOGOUT });

	for (const attempt of ['offline', 'waking']) {
		await logOut.click();

		await expect(page.getByRole('alert'), attempt).toHaveText(
			en.AUTH.LOGOUT_FAILED
		);
		await expect(page, attempt).toHaveURL('/account');
		await expect(header.getByRole('link', { name: 'Account' })).toBeVisible();
	}

	await logOut.click();

	await expect(page).toHaveURL('/');
	await expect(header.getByRole('link', { name: 'Log In' })).toBeVisible();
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

/**
 * The space between two elements, one above the other.
 *
 * @param upper - The element above.
 * @param lower - The element below.
 * @returns The distance in pixels from the upper one's bottom to the lower
 *   one's top.
 */
async function spaceBetween(upper: Locator, lower: Locator): Promise<number> {
	const top = await upper.boundingBox();
	const bottom = await lower.boundingBox();
	if (!top || !bottom) throw new Error('An element is not shown');
	return Math.round(bottom.y - (top.y + top.height));
}

test("the resend button's empty message line adds no space; with its text, the line keeps its own", async ({
	page,
}) => {
	await stubSignedInVisitor(page, false);
	await stubResendVerification(page);
	await page.goto('/account');
	const main = page.getByRole('main');
	const address = main.locator('dl');
	// its label becomes a countdown once an email has gone out
	const resend = main.getByRole('button', { name: /^Resend/ });
	const logout = main.getByRole('button', { name: en.AUTH.LOGOUT });
	await expect(address).toContainText(en.AUTH.EMAIL_NOT_VERIFIED);

	// evenly spaced: before, the empty line added 8 px above the button
	const aboveLogout = await spaceBetween(resend, logout);
	expect(await spaceBetween(address, resend)).toBe(aboveLogout);

	await resend.click();
	const sent = main
		.getByRole('status')
		.filter({ hasText: en.AUTH.VERIFY_RESEND_SUCCESS });
	await expect(sent).toBeVisible();

	expect(await spaceBetween(address, sent)).toBe(aboveLogout);
	expect(await spaceBetween(sent, resend)).toBe(8);
});
