import { describe, expect, it } from 'vitest';

import { ApiError } from '@/api/authApi';
import i18n from '@/i18n/config';
import en from '@/i18n/en/common.json';
import fr from '@/i18n/fr/common.json';
import { authErrorCode, authErrorMessage } from '@/utils/auth/authErrors';
import { PASSWORD_RULES } from '@/utils/auth/passwordRules';

/** `t` fixed to one language, whatever the test before left selected. */
const t = i18n.getFixedT('en');

describe('authErrorMessage', () => {
	it("says the server couldn't be reached when fetch itself fails", () => {
		// what fetch throws offline, or when the browser blocks the request
		const offline = new TypeError('Failed to fetch');

		expect(authErrorMessage(t, offline)).toBe(en.AUTH.NETWORK_ERROR);
	});

	describe('an answer with a code', () => {
		it.each([
			['INVALID_CREDENTIALS', en.AUTH.INVALID_CREDENTIALS],
			['EMAIL_IN_USE', en.AUTH.EMAIL_IN_USE],
			['RATE_LIMITED', en.AUTH.RATE_LIMITED],
			['INTERNAL_ERROR', en.AUTH.SERVER_ERROR],
			['ROUTE_NOT_FOUND', en.AUTH.SERVER_ERROR],
			['INVALID_JSON', en.AUTH.SERVER_ERROR],
			['PAYLOAD_TOO_LARGE', en.AUTH.SERVER_ERROR],
			['EMAIL_INVALID', en.AUTH.EMAIL_INVALID],
			['CREDENTIALS_REQUIRED', en.AUTH.SERVER_ERROR],
			['EMAIL_ALREADY_VERIFIED', en.AUTH.EMAIL_ALREADY_VERIFIED],
			['USER_NOT_FOUND', en.AUTH.SERVER_ERROR],
			['VERIFICATION_TOKEN_INVALID', en.AUTH.VERIFY_FAILED],
			['VERIFICATION_TOKEN_REQUIRED', en.AUTH.VERIFY_FAILED],
			['EMAIL_REQUIRED', en.AUTH.SERVER_ERROR],
			['RESET_TOKEN_INVALID', en.AUTH.RESET_TOKEN_INVALID],
			['RESET_FIELDS_REQUIRED', en.AUTH.SERVER_ERROR],
		])('translates %s', (code, message) => {
			// a 400 alone would show the server's text: the code decides
			const error = new ApiError(400, 'whatever the server wrote', code);

			expect(authErrorMessage(t, error)).toBe(message);
		});

		it.each(PASSWORD_RULES.map((rule) => rule.code))(
			'translates %s, a password rule the page checks first',
			(code) => {
				// these come back only if the server's rules have changed since
				// the app's copy (passwordRules.ts) was written
				const error = new ApiError(400, 'Password must…', code);

				expect(authErrorMessage(t, error)).toBe(en.AUTH.PASSWORD_RULES_UNMET);
			}
		);

		it('reads the code before the status', () => {
			// The backend never sends this pair; it pins the order, since
			// today's codes and statuses always agree.
			const error = new ApiError(401, 'x', 'RATE_LIMITED');

			expect(authErrorMessage(t, error, 'login')).toBe(en.AUTH.RATE_LIMITED);
		});

		it('falls back to the status for a code it has no message for', () => {
			// a code added to the backend after this app was built
			const newer = (status: number, text: string) =>
				new ApiError(status, text, 'A_NEWER_CODE');

			expect(authErrorMessage(t, newer(429, 'x'))).toBe(en.AUTH.RATE_LIMITED);
			expect(authErrorMessage(t, newer(400, 'Pick a shorter name'))).toBe(
				'Pick a shorter name'
			);
		});

		it.each(['toString', 'constructor', '__proto__'])(
			'treats %s, a name every object has, as an unknown code',
			(code) => {
				const error = new ApiError(400, 'the server text', code);

				expect(authErrorMessage(t, error)).toBe('the server text');
			}
		);

		it('answers in the language of the `t` it is given', () => {
			const french = i18n.getFixedT('fr');
			const error = new ApiError(400, 'Invalid JSON body', 'INVALID_JSON');

			expect(authErrorMessage(french, error)).toBe(fr.AUTH.SERVER_ERROR);
		});
	});

	describe('an answer without a code (a server older than the codes)', () => {
		it('calls a 401 "wrong email or password" on the login form only', () => {
			const refused = new ApiError(401, 'Login code is invalid or expired');

			expect(authErrorMessage(t, refused, 'login')).toBe(
				en.AUTH.INVALID_CREDENTIALS
			);
			// elsewhere a 401 isn't about a password: the server's text says what
			expect(authErrorMessage(t, refused)).toBe(
				'Login code is invalid or expired'
			);
		});

		it.each([
			[409, en.AUTH.EMAIL_IN_USE],
			[429, en.AUTH.RATE_LIMITED],
			[500, en.AUTH.SERVER_ERROR],
			[502, en.AUTH.SERVER_ERROR],
		])('translates a %i answer', (status, message) => {
			const error = new ApiError(status, 'whatever the server wrote');

			expect(authErrorMessage(t, error, 'login')).toBe(message);
		});

		it("keeps the server's text for a rule the app has no message for", () => {
			const rule = new ApiError(400, 'Password must be at least 8 characters');

			expect(authErrorMessage(t, rule)).toBe(
				'Password must be at least 8 characters'
			);
		});

		it('answers in the language of the `t` it is given', () => {
			const french = i18n.getFixedT('fr');

			expect(authErrorMessage(french, new ApiError(429, 'x'))).toBe(
				fr.AUTH.RATE_LIMITED
			);
		});
	});

	it.each([
		['an answer the app could not use', new Error('The answer holds no user')],
		['an answer that was not JSON', new SyntaxError('Unexpected token <')],
		['something that is not an error', 'oops'],
	])('blames our side, not the network, for %s', (_label, thrown) => {
		expect(authErrorMessage(t, thrown)).toBe(en.AUTH.SERVER_ERROR);
	});

	describe("a call that needs a session ('signedIn')", () => {
		it.each(['SESSION_INVALID', 'ACCESS_TOKEN_REQUIRED', null])(
			'asks the visitor to log in for a 401 (code %s)',
			(code) => {
				// by the time a 401 reaches the page, the API layer has already
				// tried to refresh the session: there is none
				const refused = new ApiError(401, 'Access token required', code);

				expect(authErrorMessage(t, refused, 'signedIn')).toBe(
					en.AUTH.LOGIN_REQUIRED
				);
			}
		);
	});

	describe('an error from an RTK Query call (`.unwrap()`)', () => {
		it("reads a refusal's code and text, as from an ApiError", () => {
			const refused = {
				status: 400,
				data: {
					error: 'Email is already verified',
					code: 'EMAIL_ALREADY_VERIFIED',
				},
			};

			expect(authErrorMessage(t, refused)).toBe(en.AUTH.EMAIL_ALREADY_VERIFIED);
		});

		it('reads a refusal without a code by its status, then its text', () => {
			expect(authErrorMessage(t, { status: 429, data: { error: 'x' } })).toBe(
				en.AUTH.RATE_LIMITED
			);
			expect(
				authErrorMessage(t, { status: 400, data: { error: 'Pick another' } })
			).toBe('Pick another');
			expect(authErrorMessage(t, { status: 401, data: {} }, 'signedIn')).toBe(
				en.AUTH.LOGIN_REQUIRED
			);
		});

		it.each([
			[
				'fetch failed',
				{ status: 'FETCH_ERROR', error: 'TypeError: Failed to fetch' },
			],
			['no answer in time', { status: 'TIMEOUT_ERROR', error: 'AbortError' }],
		])("says the server couldn't be reached when %s", (_label, error) => {
			expect(authErrorMessage(t, error)).toBe(en.AUTH.NETWORK_ERROR);
		});

		it.each([
			[502, en.AUTH.SERVER_ERROR],
			[429, en.AUTH.RATE_LIMITED],
			// a success whose body isn't JSON: the server answered oddly
			[200, en.AUTH.SERVER_ERROR],
		])(
			'reads a %i answer that was not JSON by its status',
			(status, message) => {
				// a proxy's HTML page, say
				const notJson = {
					status: 'PARSING_ERROR',
					originalStatus: status,
					data: '<html>…</html>',
					error: 'SyntaxError: Unexpected token <',
				};

				expect(authErrorMessage(t, notJson)).toBe(message);
			}
		);
	});
});

describe('authErrorCode', () => {
	it.each([
		[
			'an error from an auth call',
			new ApiError(400, 'Email is already verified', 'EMAIL_ALREADY_VERIFIED'),
		],
		[
			'an error from an RTK Query call',
			{
				status: 400,
				data: {
					error: 'Email is already verified',
					code: 'EMAIL_ALREADY_VERIFIED',
				},
			},
		],
	])("reads the server's code from %s", (_label, thrown) => {
		expect(authErrorCode(thrown)).toBe('EMAIL_ALREADY_VERIFIED');
	});

	it.each([
		['fetch failing', new TypeError('Failed to fetch')],
		["RTK Query's fetch failing", { status: 'FETCH_ERROR', error: 'x' }],
		['an answer without a code', new ApiError(400, 'Bad request')],
		['anything else', undefined],
	])('gives null for %s', (_label, thrown) => {
		expect(authErrorCode(thrown)).toBeNull();
	});
});
