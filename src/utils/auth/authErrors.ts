import type { TFunction } from 'i18next';

import { ApiError, errorFields } from '@/api/authApi';

/**
 * The backend's error codes this app has a message for, and that message.
 * A code never changes meaning, so matching it is safe; the server's English
 * text isn't. Several codes can share a message.
 *
 * Here: the codes every app on the backend can get, and the sign-in,
 * register, verification, resend-verification, forgot-password and
 * new-password ones. Left out on purpose: a refused origin (the
 * browser hides that answer, so fetch fails first), the session codes (the
 * session store acts on the status), and the Google one-time code (its page
 * names its own problems).
 */
const CODE_MESSAGES = {
	INVALID_CREDENTIALS: 'AUTH.INVALID_CREDENTIALS',
	EMAIL_IN_USE: 'AUTH.EMAIL_IN_USE',
	EMAIL_INVALID: 'AUTH.EMAIL_INVALID',
	// The form checks these before sending (passwordRules.ts), so they come
	// back only if the backend's rules have changed since.
	PASSWORD_TOO_SHORT: 'AUTH.PASSWORD_RULES_UNMET',
	PASSWORD_TOO_LONG: 'AUTH.PASSWORD_RULES_UNMET',
	PASSWORD_NEEDS_UPPERCASE: 'AUTH.PASSWORD_RULES_UNMET',
	PASSWORD_NEEDS_LOWERCASE: 'AUTH.PASSWORD_RULES_UNMET',
	PASSWORD_NEEDS_NUMBER: 'AUTH.PASSWORD_RULES_UNMET',
	RATE_LIMITED: 'AUTH.RATE_LIMITED',
	INTERNAL_ERROR: 'AUTH.SERVER_ERROR',
	// the server couldn't use what the app sent: our mistake, not the visitor's
	ROUTE_NOT_FOUND: 'AUTH.SERVER_ERROR',
	INVALID_JSON: 'AUTH.SERVER_ERROR',
	PAYLOAD_TOO_LARGE: 'AUTH.SERVER_ERROR',
	// the forms never send an empty field
	CREDENTIALS_REQUIRED: 'AUTH.SERVER_ERROR',
	EMAIL_ALREADY_VERIFIED: 'AUTH.EMAIL_ALREADY_VERIFIED',
	// the session is valid but its account is gone: nothing the visitor can fix
	USER_NOT_FOUND: 'AUTH.SERVER_ERROR',
	// the emailed link: unknown, used or older than 24 hours, or cut short
	// (the page sends no request for a link with no token at all)
	VERIFICATION_TOKEN_INVALID: 'AUTH.VERIFY_FAILED',
	VERIFICATION_TOKEN_REQUIRED: 'AUTH.VERIFY_FAILED',
	// the forgot-password form never sends an empty email
	EMAIL_REQUIRED: 'AUTH.SERVER_ERROR',
	// the reset link: unknown, used or older than an hour
	RESET_TOKEN_INVALID: 'AUTH.RESET_TOKEN_INVALID',
	// the new-password form never sends an empty field
	RESET_FIELDS_REQUIRED: 'AUTH.SERVER_ERROR',
} as const;

/** A code `CODE_MESSAGES` has a message for. */
type KnownCode = keyof typeof CODE_MESSAGES;

/**
 * Checks that a code from the server is one the app has a message for.
 *
 * @param code - The answer's code, or null when it had none.
 * @returns `true` for one of `CODE_MESSAGES`' own names; `false` for any
 *   other, even a name every object has (`toString`).
 */
function isKnownCode(code: string | null): code is KnownCode {
	return code !== null && Object.hasOwn(CODE_MESSAGES, code);
}

/**
 * Turns an error from an RTK Query call into what `authApi` throws for the
 * same failure, so one set of rules reads both. `.unwrap()` throws RTK
 * Query's own plain objects, not `ApiError`s: `{ status: 400, data: { error,
 * code } }` for a refusal, `{ status: 'FETCH_ERROR' }` when fetch failed,
 * `{ status: 'PARSING_ERROR', originalStatus: 502 }` for an answer that
 * wasn't JSON.
 *
 * @param error - What was caught.
 * @returns An `ApiError` for a refusal, fetch's `TypeError` when the server
 *   couldn't be reached, or the error unchanged (anything else, including an
 *   `ApiError`).
 */
function fromQueryError(error: unknown): unknown {
	// RTK Query's errors are plain objects with a status; authApi's are Errors
	if (
		error instanceof Error ||
		typeof error !== 'object' ||
		error === null ||
		!('status' in error)
	) {
		return error;
	}
	const { status } = error;

	// the server refused: its body holds the text and the code
	if (typeof status === 'number') {
		const { text, code } = errorFields('data' in error ? error.data : null);
		return new ApiError(status, text ?? `HTTP ${status}`, code ?? null);
	}

	// a refusal whose body wasn't JSON (a proxy's error page): only its
	// status is known, as in authApi
	if (
		status === 'PARSING_ERROR' &&
		'originalStatus' in error &&
		typeof error.originalStatus === 'number' &&
		error.originalStatus >= 400
	) {
		return new ApiError(error.originalStatus, `HTTP ${error.originalStatus}`);
	}

	// fetch itself failed, or no answer came in time
	if (status === 'FETCH_ERROR' || status === 'TIMEOUT_ERROR') {
		return new TypeError('Failed to fetch');
	}

	return error;
}

/**
 * The code the server sent with a refusal, from whatever an auth call threw
 * (what `authApi` throws, or an RTK Query call's `.unwrap()`). For a page
 * that must act on one answer, not only show its message.
 *
 * @param thrown - What was caught.
 * @returns The code, e.g. `'EMAIL_ALREADY_VERIFIED'`, or `null` when there
 *   is none: the server couldn't be reached, or its answer had no code.
 */
export function authErrorCode(thrown: unknown): string | null {
	const error = fromQueryError(thrown);
	return error instanceof ApiError ? error.code : null;
}

/**
 * What kind of call failed, which decides what a 401 without a known code
 * means (see `authErrorMessage`).
 */
export type AuthErrorFlow = 'login' | 'signedIn' | 'other';

/**
 * Turns whatever an auth call threw into a message for the visitor, in the
 * UI language. Pages show the result in `FormError`; they never show an
 * error's own text or test its wording. It reads what `authApi` throws and
 * what an RTK Query call's `.unwrap()` throws alike.
 *
 * A refusal is read in order: its code, when the app knows it; else its
 * status (an answer from a server older than the codes, or with a code
 * newer than this app); else the server's own text, which says what to fix,
 * though in English only.
 *
 * @param t - The translate function from `useTranslation()`.
 * @param thrown - What was caught.
 * @param flow - What kind of call failed, which decides what a 401 without
 *   a known code means: on `'login'`, a wrong email or password; on
 *   `'signedIn'` (a call that needs a session, made through RTK Query, which
 *   has already tried to refresh it), that there's no session: log in. Else
 *   (default `'other'`) it's about a code or a link, and the server's text
 *   says which.
 * @returns The message, e.g. "Wrong email or password."
 */
export function authErrorMessage(
	t: TFunction,
	thrown: unknown,
	flow: AuthErrorFlow = 'other'
): string {
	const error = fromQueryError(thrown);

	// the server answered with an error status
	if (error instanceof ApiError) {
		// its code names the problem exactly
		if (isKnownCode(error.code)) return t(CODE_MESSAGES[error.code]);

		// no code the app knows: the status says what kind of problem it is
		if (error.status === 401 && flow === 'login') {
			return t('AUTH.INVALID_CREDENTIALS');
		}
		if (error.status === 401 && flow === 'signedIn') {
			return t('AUTH.LOGIN_REQUIRED');
		}
		if (error.status === 409) return t('AUTH.EMAIL_IN_USE');
		if (error.status === 429) return t('AUTH.RATE_LIMITED');
		if (error.status >= 500) return t('AUTH.SERVER_ERROR');
		return error.message;
	}

	// fetch itself failed, with its TypeError: offline, the server is down,
	// or the browser blocked the request (an origin the API doesn't allow)
	if (error instanceof TypeError) return t('AUTH.NETWORK_ERROR');

	// The server did answer, with something the app can't use (no user in
	// a sign-in answer, a body that isn't JSON). Not the visitor's
	// connection, so don't send them to check it.
	return t('AUTH.SERVER_ERROR');
}
