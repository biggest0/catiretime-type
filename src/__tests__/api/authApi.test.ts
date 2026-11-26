import { afterEach, describe, expect, it, vi } from 'vitest';

import {
	ApiError,
	postForgotPassword,
	postGoogleExchange,
	postLogin,
	postLogout,
	postRefreshToken,
	postRegister,
	postResetPassword,
	postVerifyEmail,
} from '@/api/authApi';
import { API_URL } from '@/config/config';
import { APP_ID } from '@/constants/site';

/**
 * Builds a JSON response, as the backend sends.
 *
 * @param body - The response body.
 * @param status - The HTTP status.
 * @returns A Response for the fetch stub to return.
 */
function jsonResponse(body: unknown, status: number): Response {
	return new Response(JSON.stringify(body), {
		status,
		headers: { 'Content-Type': 'application/json' },
	});
}

/**
 * Replaces fetch with a stub that answers once.
 *
 * @param response - What the stub answers.
 * @returns The stub, to check how it was called.
 */
function stubFetch(response: Response) {
	return vi.spyOn(globalThis, 'fetch').mockResolvedValue(response);
}

const user = { id: 'u1', email: 'cat@example.com' };

afterEach(() => {
	vi.restoreAllMocks();
});

describe('authApi', () => {
	it('posts JSON with the session cookies and returns the body', async () => {
		const fetchStub = stubFetch(jsonResponse({ user }, 200));

		const result = await postLogin({ email: user.email, password: 'pw' });

		expect(result).toEqual({ user });
		expect(fetchStub).toHaveBeenCalledWith(`${API_URL}/auth/user/login`, {
			method: 'POST',
			credentials: 'include',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ email: user.email, password: 'pw' }),
		});
	});

	it("maps the server's user to the app's", async () => {
		stubFetch(jsonResponse({ user: { ...user, email_verified: false } }, 200));

		const result = await postRefreshToken();

		// the app's name for the flag, and no snake_case left over
		expect(result).toStrictEqual({ user: { ...user, emailVerified: false } });
	});

	it('sends no body for endpoints that take none', async () => {
		const fetchStub = stubFetch(jsonResponse({ user }, 200));

		await postRefreshToken();

		expect(fetchStub).toHaveBeenCalledWith(`${API_URL}/auth/user/refresh`, {
			method: 'POST',
			credentials: 'include',
		});
	});

	it('names this app when registering, so the email links back to it', async () => {
		const fetchStub = stubFetch(jsonResponse({ user }, 201));

		await postRegister({ email: user.email, password: 'pw' });

		const [, init] = fetchStub.mock.calls[0];
		expect(JSON.parse(String(init?.body))).toEqual({
			email: user.email,
			password: 'pw',
			app: APP_ID,
		});
	});

	it('asks for a reset link, naming this app so the link opens it', async () => {
		const fetchStub = stubFetch(
			jsonResponse({ message: 'If an account with that email exists…' }, 200)
		);

		await postForgotPassword(user.email);

		expect(fetchStub).toHaveBeenCalledWith(
			`${API_URL}/auth/user/forgot-password`,
			{
				method: 'POST',
				credentials: 'include',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ email: user.email, app: APP_ID }),
			}
		);
	});

	it("sends the reset link's token with the new password, as typed", async () => {
		const fetchStub = stubFetch(
			jsonResponse({ message: 'Password has been reset successfully.' }, 200)
		);

		await postResetPassword('f00d', ' Abcdefg1 ');

		expect(fetchStub).toHaveBeenCalledWith(
			`${API_URL}/auth/user/reset-password`,
			{
				method: 'POST',
				credentials: 'include',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ token: 'f00d', newPassword: ' Abcdefg1 ' }),
			}
		);
	});

	it("exchanges Google's one-time code for a session, as loginCode", async () => {
		const fetchStub = stubFetch(jsonResponse({ user }, 200));

		const result = await postGoogleExchange('c0de');

		// the backend reads `loginCode`, the name its redirect gave the code
		expect(fetchStub).toHaveBeenCalledWith(
			`${API_URL}/auth/user/google/exchange`,
			{
				method: 'POST',
				credentials: 'include',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ loginCode: 'c0de' }),
			}
		);
		expect(result).toEqual({ user });
	});

	it("sends the emailed link's token to be checked", async () => {
		const fetchStub = stubFetch(
			jsonResponse({ message: 'Email verified successfully.' }, 200)
		);

		await postVerifyEmail('a1b2c3');

		expect(fetchStub).toHaveBeenCalledWith(
			`${API_URL}/auth/user/verify-email`,
			{
				method: 'POST',
				credentials: 'include',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ token: 'a1b2c3' }),
			}
		);
	});

	it("throws an ApiError with the status, the server's text and its code", async () => {
		stubFetch(
			jsonResponse({ error: 'Email already in use', code: 'EMAIL_IN_USE' }, 409)
		);

		const error = await postRegister({ email: user.email, password: 'pw' })
			// hand the rejection back as a value, so it can be inspected
			.catch((caught: unknown) => caught);

		expect(error).toBeInstanceOf(ApiError);
		expect(error).toMatchObject({
			status: 409,
			message: 'Email already in use',
			code: 'EMAIL_IN_USE',
		});
	});

	it.each([
		['no code (a server older than the codes)', { error: 'Refused' }],
		['a code that is not text', { error: 'Refused', code: 42 }],
	])('gives a null code when the answer has %s', async (_label, body) => {
		stubFetch(jsonResponse(body, 400));

		await expect(postRefreshToken()).rejects.toMatchObject({
			status: 400,
			message: 'Refused',
			code: null,
		});
	});

	it('names the status when the error body is not JSON', async () => {
		stubFetch(new Response('<html>Bad gateway</html>', { status: 502 }));

		await expect(postRefreshToken()).rejects.toMatchObject({
			status: 502,
			message: 'HTTP 502',
			code: null,
		});
	});

	it("passes fetch's own error through when the server can't be reached", async () => {
		vi.spyOn(globalThis, 'fetch').mockRejectedValue(
			new TypeError('Failed to fetch')
		);

		await expect(postLogout()).rejects.toThrow(TypeError);
	});

	it.each([
		['no user at all', {}],
		['a user without an id or email', { user: { name: 'cat' } }],
		[
			'a user whose email_verified is not a boolean',
			{ user: { ...user, email_verified: 'yes' } },
		],
		['something that is not an object', 'ok'],
	])('rejects a successful answer holding %s', async (_label, body) => {
		stubFetch(jsonResponse(body, 200));

		// not an ApiError: the server didn't refuse, its answer is unusable
		await expect(postRefreshToken()).rejects.toThrow(/user/);
		await expect(postRefreshToken()).rejects.not.toHaveProperty('status');
	});
});
