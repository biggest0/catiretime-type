import { expect, test } from '@playwright/test';

import en from '../src/i18n/en/common.json' with { type: 'json' };
import {
	giveSessionHint,
	stubAnonymousVisitor,
	stubResetPassword,
} from './support/stubApi';

// index.html's referrer policy (owner BD1). The new-password page's address
// holds the emailed one-time token; without the policy, browsers name that
// address in the requests the page makes (measured in all three: the full
// address with the requests for the page's own files, the origin with those
// to the API). OWASP's Forgot Password Cheat Sheet asks for `no-referrer`
// there.

/** The token in the emailed link. */
const TOKEN = 't0ken';

/** The address the password-reset email's link opens. */
const LINK = `/reset-password/${TOKEN}`;

/** A password that meets every rule. */
const GOOD = 'Abcdefg1';

test.beforeEach(async ({ page }) => {
	await stubAnonymousVisitor(page);
});

test('no request from the new-password page names the page it came from (owner BD1)', async ({
	page,
}) => {
	// every request, with the referrer it carried (null: none)
	const sent: Promise<{ url: string; referer: string | null }>[] = [];
	page.on('request', (request) =>
		sent.push(
			request
				.headerValue('referer')
				.then((referer) => ({ url: request.url(), referer }))
		)
	);
	await stubResetPassword(page);
	// a session hint (one that outlived its session: the check is refused),
	// so the startup session check is among the requests looked at
	await giveSessionHint(page);

	await page.goto(LINK);
	await page.getByLabel(en.AUTH.NEW_PASSWORD, { exact: true }).fill(GOOD);
	await page.getByLabel(en.AUTH.CONFIRM_NEW_PASSWORD).fill(GOOD);
	await page.getByRole('button', { name: en.AUTH.RESET_PASSWORD }).click();
	await expect(
		page.getByRole('heading', {
			level: 1,
			name: en.PAGES.NEW_PASSWORD.SUCCESS_TITLE,
		})
	).toBeVisible();

	const requests = await Promise.all(sent);
	// the page's own files and the API calls were all looked at
	const urls = requests.map((request) => request.url);
	expect(urls.some((url) => /\/assets\/.+\.js$/.test(url))).toBe(true);
	expect(urls.some((url) => url.endsWith('/auth/user/refresh'))).toBe(true);
	expect(urls.some((url) => url.endsWith('/auth/user/reset-password'))).toBe(
		true
	);
	// none names the page, whose address holds the token
	expect(
		requests.filter((request) => request.referer?.includes(TOKEN))
	).toEqual([]);
	// and the API is told nothing about where the visitor is. (A
	// stylesheet's own requests, its fonts, name the stylesheet in Chromium
	// and Firefox: they follow its policy, which only the server's answer
	// for it can set, and its address holds no token.)
	expect(
		requests.filter(
			(request) =>
				request.url.includes('/auth/user/') && request.referer !== null
		)
	).toEqual([]);
});

test('the API is still told which site is calling', async ({ page }) => {
	await stubResetPassword(page);
	await page.goto(LINK);

	const call = page.waitForRequest('**/auth/user/reset-password');
	await page.getByLabel(en.AUTH.NEW_PASSWORD, { exact: true }).fill(GOOD);
	await page.getByLabel(en.AUTH.CONFIRM_NEW_PASSWORD).fill(GOOD);
	await page.getByRole('button', { name: en.AUTH.RESET_PASSWORD }).click();

	// a request to another site always carries its origin: a policy that
	// sent none here would get every call refused by the API's origin check
	expect(await (await call).headerValue('origin')).toBe(
		new URL(page.url()).origin
	);
});
