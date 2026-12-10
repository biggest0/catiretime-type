import type { Page, Route } from '@playwright/test';

/** The user the fake backend signs in. */
export const TEST_USER = { id: 'user-1', email: 'reader@example.com' };

/**
 * An error answer, as the backend sends one: its status, its English text
 * (`error`) and its code, which the app translates.
 */
export interface Refusal {
	status: number;
	error: string;
	code: string;
}

/**
 * Answers the backend calls every page load makes, as for a visitor with no
 * session, so e2e tests never reach a real server. The startup session check
 * gets a 401.
 *
 * @param page - The test's page.
 */
export async function stubAnonymousVisitor(page: Page): Promise<void> {
	await page.route('**/auth/user/refresh', (route) =>
		route.fulfill({
			status: 401,
			json: { error: 'No session', code: 'SESSION_INVALID' },
		})
	);
}

/**
 * Answers the startup session check as for a visitor with a valid session:
 * it returns `TEST_USER`, and the app signs them in. Page code can't see the
 * session's cookies, so this answer is all a signed-in visitor is to it;
 * nothing is saved in the browser first, as for someone who signed in on
 * another app that shares the session.
 *
 * Call it after `stubAnonymousVisitor()` (each spec's `beforeEach`): of two
 * answers for the same address, Playwright uses the one added last.
 *
 * @param page - The test's page.
 * @param emailVerified - What the backend says about the email
 *   (`email_verified`). Left out by default, as a backend older than the
 *   flag answers.
 */
export async function stubSignedInVisitor(
	page: Page,
	emailVerified?: boolean
): Promise<void> {
	// the flag only when asked for: by default, as a backend older than it
	const user =
		emailVerified === undefined
			? TEST_USER
			: { ...TEST_USER, email_verified: emailVerified };
	await page.route('**/auth/user/refresh', (route) =>
		route.fulfill({ status: 200, json: { user } })
	);
}

/**
 * Answers a call that signs someone in: with `TEST_USER`, or with the
 * refusal given.
 *
 * @param route - The intercepted request.
 * @param refusal - The error answer to give instead, if any.
 * @param okStatus - The status of a success (201 when an account is made).
 * @returns Playwright's promise for the answer.
 */
function answerWithUser(
	route: Route,
	refusal: Refusal | undefined,
	okStatus = 200
): Promise<void> {
	if (!refusal) {
		return route.fulfill({ status: okStatus, json: { user: TEST_USER } });
	}
	const { status, ...body } = refusal;
	return route.fulfill({ status, json: body });
}

/**
 * Answers the sign-in call. Without an argument the sign-in works and
 * returns `TEST_USER`; pass a refusal to test a failed one:
 * `stubLogin(page, { status: 401, error: 'Invalid email or password.',
 * code: 'INVALID_CREDENTIALS' })`.
 *
 * @param page - The test's page.
 * @param refusal - The error answer to give instead.
 */
export async function stubLogin(page: Page, refusal?: Refusal): Promise<void> {
	await page.route('**/auth/user/login', (route) =>
		answerWithUser(route, refusal)
	);
}

/**
 * Answers the register call. Without an argument the account is made and
 * `TEST_USER` is signed in, as the backend does; pass a refusal to test a
 * failed one.
 *
 * @param page - The test's page.
 * @param refusal - The error answer to give instead.
 * @returns How many register calls the page has made so far, read when
 *   called: a form that should refuse before sending must leave it at 0.
 */
export async function stubRegister(
	page: Page,
	refusal?: Refusal
): Promise<() => number> {
	let calls = 0;
	await page.route('**/auth/user/register', (route) => {
		calls += 1;
		return answerWithUser(route, refusal, 201);
	});
	return () => calls;
}

/**
 * Answers the call that emails a signed-in account a new verification link.
 * Without an argument the email "goes out"; pass a refusal to test a failed
 * one.
 *
 * @param page - The test's page.
 * @param refusal - The error answer to give instead.
 * @returns How many resend calls the page has made so far, read when called.
 */
export async function stubResendVerification(
	page: Page,
	refusal?: Refusal
): Promise<() => number> {
	let calls = 0;
	await page.route('**/auth/user/resend-verification', (route) => {
		calls += 1;
		if (!refusal) {
			return route.fulfill({
				status: 200,
				json: { message: 'Verification email sent.' },
			});
		}
		const { status, ...body } = refusal;
		return route.fulfill({ status, json: body });
	});
	return () => calls;
}

/**
 * Answers the call that checks the emailed verification link's token, as the
 * backend does: the first token sent is accepted and then used up, so any
 * later request is refused with `VERIFICATION_TOKEN_INVALID`. Pass a
 * refusal to refuse every request instead.
 *
 * @param page - The test's page.
 * @param refusal - The error answer to give every request.
 * @returns The tokens the page has sent so far, read when called.
 */
export async function stubVerifyEmail(
	page: Page,
	refusal?: Refusal
): Promise<() => string[]> {
	const tokens: string[] = [];
	await page.route('**/auth/user/verify-email', (route) => {
		const body: unknown = route.request().postDataJSON();
		const token =
			typeof body === 'object' && body !== null && 'token' in body
				? String(body.token)
				: '';
		tokens.push(token);

		const answer = refusal ?? {
			status: 401,
			error: 'Invalid or expired verification token',
			code: 'VERIFICATION_TOKEN_INVALID',
		};
		if (!refusal && tokens.length === 1) {
			return route.fulfill({
				status: 200,
				json: { message: 'Email verified successfully.' },
			});
		}
		const { status, ...json } = answer;
		return route.fulfill({ status, json });
	});
	return () => tokens;
}

/**
 * Answers the request for a password-reset link. Without an argument it
 * answers as the backend does for any address, with or without an account;
 * pass a refusal to test a failed request.
 *
 * @param page - The test's page.
 * @param refusal - The error answer to give instead.
 * @returns The bodies the page has sent so far, read when called.
 */
export async function stubForgotPassword(
	page: Page,
	refusal?: Refusal
): Promise<() => unknown[]> {
	const bodies: unknown[] = [];
	await page.route('**/auth/user/forgot-password', (route) => {
		bodies.push(route.request().postDataJSON());
		if (!refusal) {
			return route.fulfill({
				status: 200,
				json: {
					message:
						'If an account with that email exists, a reset link has been sent.',
				},
			});
		}
		const { status, ...json } = refusal;
		return route.fulfill({ status, json });
	});
	return () => bodies;
}

/**
 * Answers the call that sets a new password with the reset link's token.
 * Without an argument the password is changed; pass a refusal to test a
 * failed one.
 *
 * @param page - The test's page.
 * @param refusal - The error answer to give instead.
 * @returns The bodies the page has sent so far, read when called.
 */
export async function stubResetPassword(
	page: Page,
	refusal?: Refusal
): Promise<() => unknown[]> {
	const bodies: unknown[] = [];
	await page.route('**/auth/user/reset-password', (route) => {
		bodies.push(route.request().postDataJSON());
		if (!refusal) {
			return route.fulfill({
				status: 200,
				json: { message: 'Password has been reset successfully.' },
			});
		}
		const { status, ...json } = refusal;
		return route.fulfill({ status, json });
	});
	return () => bodies;
}

/**
 * Answers the sign-out call, as the backend does (it clears the session's
 * cookies, which page code never sees).
 *
 * @param page - The test's page.
 * @returns How many sign-out calls the page has made so far, read when called.
 */
export async function stubLogout(page: Page): Promise<() => number> {
	let calls = 0;
	await page.route('**/auth/user/logout', (route) => {
		calls += 1;
		return route.fulfill({
			status: 200,
			json: { message: 'Logged out successfully' },
		});
	});
	return () => calls;
}

/**
 * Answers the Google code exchange: the last step of a Google sign-in, made
 * by the Google return page. Without an argument it signs `TEST_USER` in.
 *
 * @param page - The test's page.
 * @param refusal - The error answer to give instead.
 */
export async function stubGoogleExchange(
	page: Page,
	refusal?: Refusal
): Promise<void> {
	await page.route('**/auth/user/google/exchange', (route) =>
		answerWithUser(route, refusal)
	);
}
