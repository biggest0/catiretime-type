import { expect, test } from '@playwright/test';

import en from '../src/i18n/en/common.json' with { type: 'json' };
import {
	AUTH_USER,
	GOOGLE_OAUTH_RETURN_TO,
	GOOGLE_OAUTH_STATE,
} from '../src/constants/keys';
import {
	giveSessionHint,
	stubAnonymousVisitor,
	stubGoogleExchange,
	stubLogin,
	stubLogout,
	stubSignedInVisitor,
	TEST_USER,
} from './support/stubApi';
import { homeAddress } from './support/home';

// Signing in, in the built app, against the fake backend.

test.beforeEach(async ({ page }) => {
	await stubAnonymousVisitor(page);
});

// The backend's session hint cookie says whether a session may exist; without
// it there's none on any Çatire app (signed out there, or never signed in).
test('without the session hint, nothing is asked and a saved user is forgotten', async ({
	page,
}) => {
	const sessionChecks: string[] = [];
	page.on('request', (request) => {
		if (request.url().endsWith('/auth/user/refresh')) {
			sessionChecks.push(request.url());
		}
	});
	// a user saved on an earlier visit, as a sign-in here leaves it
	await page.addInitScript(([key, user]) => localStorage.setItem(key, user), [
		AUTH_USER,
		JSON.stringify(TEST_USER),
	] as const);
	await page.goto('/');

	await expect(
		page.getByRole('banner').getByRole('link', { name: 'Log In' })
	).toBeVisible();
	expect(
		await page.evaluate((key) => localStorage.getItem(key), AUTH_USER)
	).toBe(null);
	expect(sessionChecks).toEqual([]);
});

// Another tab, or another Çatire app, renewed the session with the same
// cookie a moment before: the server refuses this page's check, then accepts
// its second try, which carries the new cookie.
test('a session check refused once is asked again and signs the visitor in', async ({
	page,
}) => {
	let sessionChecks = 0;
	await giveSessionHint(page);
	await page.route('**/auth/user/refresh', (route) => {
		sessionChecks += 1;
		return sessionChecks === 1
			? route.fulfill({
					status: 401,
					json: { error: 'No session', code: 'SESSION_INVALID' },
				})
			: route.fulfill({ status: 200, json: { user: TEST_USER } });
	});
	await page.goto('/');

	await expect(
		page.getByRole('banner').getByRole('link', { name: 'Account' })
	).toBeVisible();
	expect(sessionChecks).toBe(2);
});

test('signing in returns to the page the visitor logged in from', async ({
	page,
}) => {
	await stubLogin(page);
	// a page that stays public
	await page.goto('/privacy');
	await page.getByRole('banner').getByRole('link', { name: 'Log In' }).click();

	await page.getByLabel('Email').fill(TEST_USER.email);
	await page.getByLabel('Password').fill('a password');
	await page.getByRole('button', { name: 'Log In' }).click();

	await expect(page).toHaveURL('/privacy');
	// the header now offers the account, not the login page
	await expect(
		page.getByRole('banner').getByRole('link', { name: 'Account' })
	).toBeVisible();
});

test('signing in on a login page opened directly leads home', async ({
	page,
}) => {
	await stubLogin(page);
	await page.goto('/login');

	await page.getByLabel('Email').fill(TEST_USER.email);
	await page.getByLabel('Password').fill('a password');
	await page.getByRole('button', { name: 'Log In' }).click();

	await expect(page).toHaveURL(homeAddress());
	// Back doesn't return to the form
	await page.goBack();
	await expect(page).not.toHaveURL('/login');
});

test('a refused sign-in says why and keeps what was typed', async ({
	page,
}) => {
	await stubLogin(page, {
		status: 401,
		error: 'Invalid email or password.',
		code: 'INVALID_CREDENTIALS',
	});
	await page.goto('/login');

	await page.getByLabel('Email').fill(TEST_USER.email);
	await page.getByLabel('Password').fill('not the password');
	await page.getByLabel('Password').press('Enter');

	await expect(page.getByRole('alert')).toHaveText(en.AUTH.INVALID_CREDENTIALS);
	await expect(page).toHaveURL('/login');
	await expect(page.getByLabel('Email')).toHaveValue(TEST_USER.email);
});

test('an empty form names each field and focuses the first', async ({
	page,
}) => {
	await page.goto('/login');

	await page.getByRole('button', { name: 'Log In' }).click();

	await expect(page.getByText(en.AUTH.EMAIL_REQUIRED)).toBeVisible();
	await expect(page.getByText(en.AUTH.PASSWORD_REQUIRED)).toBeVisible();
	await expect(page.getByLabel('Email')).toBeFocused();
});

// Tabs share the session's cookies, so a sign-in or sign-out in one is one
// in every tab; the other tabs follow without a reload (plan 5.2).
test.describe('another tab of the app', () => {
	test('signing in there signs this tab in too', async ({ page }) => {
		await page.goto('/');
		const header = page.getByRole('banner');
		await expect(header.getByRole('link', { name: 'Log In' })).toBeVisible();

		const other = await page.context().newPage();
		await stubAnonymousVisitor(other);
		await stubLogin(other);
		await other.goto('/login');
		await other.getByLabel('Email').fill(TEST_USER.email);
		await other.getByLabel('Password').fill('a password');
		await other.getByRole('button', { name: 'Log In' }).click();

		// no reload: this tab's own check would be refused by its stub
		await expect(header.getByRole('link', { name: 'Account' })).toBeVisible();
	});

	test('signing out there takes this tab off the account page', async ({
		page,
	}) => {
		await stubSignedInVisitor(page);
		await page.goto('/account');
		await expect(
			page.getByRole('heading', { level: 1, name: en.PAGES.ACCOUNT.TITLE })
		).toBeVisible();

		const other = await page.context().newPage();
		await stubAnonymousVisitor(other);
		await stubSignedInVisitor(other);
		await stubLogout(other);
		await other.goto('/account');
		await other.getByRole('button', { name: en.AUTH.LOGOUT }).click();

		await expect(page).toHaveURL(homeAddress());
		await expect(
			page.getByRole('banner').getByRole('link', { name: 'Log In' })
		).toBeVisible();
	});
});

test.describe('coming back from Google', () => {
	/** The state the login page saved before leaving for Google. */
	const STATE = 'type.0b9c6f4e-3a5d-4c1e-9f7a-2d8b6e5c4a31';

	test.beforeEach(async ({ page }) => {
		// what the login page saves in this tab before leaving for Google
		await page.goto('/');
		await page.evaluate(
			([stateKey, state, returnKey]) => {
				sessionStorage.setItem(stateKey, state);
				sessionStorage.setItem(returnKey, '/privacy');
			},
			[GOOGLE_OAUTH_STATE, STATE, GOOGLE_OAUTH_RETURN_TO]
		);
	});

	test('signs in and returns to the page the sign-in started from', async ({
		page,
	}) => {
		await stubGoogleExchange(page);

		// where the backend sends the visitor after Google
		await page.goto(`/auth/google/callback?loginCode=code-1&state=${STATE}`);

		await expect(page).toHaveURL('/privacy');
		await expect(
			page.getByRole('banner').getByRole('link', { name: 'Account' })
		).toBeVisible();
	});

	test('refuses a return with another state, on the login page', async ({
		page,
	}) => {
		await stubGoogleExchange(page);

		await page.goto('/auth/google/callback?loginCode=code-1&state=type.forged');

		await expect(page).toHaveURL('/login');
		await expect(page.getByRole('alert')).toHaveText(
			en.AUTH.GOOGLE_STATE_INVALID
		);
	});

	test('an expired code ends on the login page with a message', async ({
		page,
	}) => {
		await stubGoogleExchange(page, {
			status: 401,
			error: 'Login code is invalid or expired',
			code: 'LOGIN_CODE_INVALID',
		});

		await page.goto(`/auth/google/callback?loginCode=code-1&state=${STATE}`);

		await expect(page).toHaveURL('/login');
		await expect(page.getByRole('alert')).toHaveText(en.AUTH.GOOGLE_FAILED);
	});
});
