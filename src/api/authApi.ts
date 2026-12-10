import { API_URL } from '@/config/config';
import { APP_ID } from '@/constants/site';
import { mapDTOtoAuthUser } from '@/mappers/authMapper';
import type { UserDTO } from '@/types/authDto';
import type { AuthResponse, Credentials } from '@/types/authTypes';

/**
 * Thrown when an auth endpoint answers with an error status. `code` names
 * the problem (`EMAIL_INVALID`) for the app to translate; `status` tells
 * what kind of failure it was (401, 409, 429…); `message` is the server's
 * own text, in English.
 */
export class ApiError extends Error {
	readonly status: number;
	readonly code: string | null;

	/**
	 * @param status - The HTTP status of the failed response.
	 * @param message - The server's error text, or a fallback naming the status.
	 * @param code - The server's name for the problem, or null when the answer
	 *   has none (a proxy's error page, a server older than the codes).
	 */
	constructor(status: number, message: string, code: string | null = null) {
		super(message);
		this.name = 'ApiError';
		this.status = status;
		this.code = code;
	}
}

/**
 * Picks the server's text and code out of a failed response's body, which
 * it sends as `{ "error": "Invalid email format", "code": "EMAIL_INVALID" }`.
 * Also used by `authErrorMessage` for errors from RTK Query calls.
 *
 * @param payload - The parsed body, or null when it wasn't JSON.
 * @returns `text` (the body's `error`) and `code`, each undefined when the
 *   body has no such string.
 */
export function errorFields(payload: unknown): {
	text: string | undefined;
	code: string | undefined;
} {
	if (typeof payload !== 'object' || payload === null) {
		return { text: undefined, code: undefined };
	}
	const text = 'error' in payload ? payload.error : undefined;
	const code = 'code' in payload ? payload.code : undefined;
	return {
		text: typeof text === 'string' ? text : undefined,
		code: typeof code === 'string' ? code : undefined,
	};
}

/**
 * Posts to an auth endpoint with the session cookies attached.
 *
 * @param path - The endpoint's path under API_URL, e.g. '/auth/user/login'.
 * @param body - The JSON body to send; omit it for endpoints that take none.
 * @returns The parsed JSON response.
 * @throws ApiError when the server answers with an error status. When the
 * server can't be reached, fetch's own TypeError comes through instead.
 */
async function post<T>(path: string, body?: unknown): Promise<T> {
	// the session cookies belong to the API's origin, so cross-origin calls
	// only send and accept them with credentials: 'include'
	const init: RequestInit = { method: 'POST', credentials: 'include' };
	if (body !== undefined) {
		init.headers = { 'Content-Type': 'application/json' };
		init.body = JSON.stringify(body);
	}

	const response = await fetch(`${API_URL}${path}`, init);

	// failures come as { error, code }; a body that isn't JSON (a proxy's
	// error page) falls back to naming the status, with no code
	if (!response.ok) {
		const payload: unknown = await response.json().catch(() => null);
		const { text, code } = errorFields(payload);
		throw new ApiError(
			response.status,
			text ?? `HTTP ${response.status}`,
			code ?? null
		);
	}

	return (await response.json()) as T;
}

/**
 * Checks that a value from the server has the shape of its user.
 *
 * @param value - The `user` field of the server's answer.
 * @returns `true` for an object with a string `id` and `email`, and an
 *   `email_verified` that's missing or a boolean. The backend always sends a
 *   boolean, so anything else isn't its user, like a missing id.
 */
function isUserDTO(value: unknown): value is UserDTO {
	return (
		typeof value === 'object' &&
		value !== null &&
		'id' in value &&
		typeof value.id === 'string' &&
		'email' in value &&
		typeof value.email === 'string' &&
		(!('email_verified' in value) || typeof value.email_verified === 'boolean')
	);
}

/**
 * Posts to an endpoint that answers with the signed-in user, checks the
 * answer holds one, and maps it to the app's user. The session store signs
 * in whoever this returns, so an answer without a user must not pass for a
 * sign-in.
 *
 * @param path - The endpoint's path under API_URL.
 * @param body - The JSON body to send; omit it for endpoints that take none.
 * @returns The answer, holding the app's user.
 * @throws ApiError when the server answers with an error status; a plain
 * Error when it answers 200 with no usable user (not an ApiError: the
 * server didn't refuse anything).
 */
async function postForUser(
	path: string,
	body?: unknown
): Promise<AuthResponse> {
	const answer = await post<unknown>(path, body);
	if (
		typeof answer === 'object' &&
		answer !== null &&
		'user' in answer &&
		isUserDTO(answer.user)
	) {
		return { user: mapDTOtoAuthUser(answer.user) };
	}
	throw new Error(`The answer from ${path} holds no user`);
}

/**
 * Creates an account and signs it in. It stays unverified until the emailed
 * link is opened. The request names this app (`app`), so the email's link
 * opens this app; without it the backend links to Çatire Time.
 *
 * @param credentials - The new account's email and password.
 * @returns The new user.
 * @throws ApiError 400 for an invalid email or password, 409 when the email
 * already has an account.
 */
export function postRegister(credentials: Credentials): Promise<AuthResponse> {
	return postForUser('/auth/user/register', { ...credentials, app: APP_ID });
}

/**
 * Signs in with email and password.
 *
 * @param credentials - The account's email and password.
 * @returns The signed-in user.
 * @throws ApiError 401 for a wrong email or password.
 */
export function postLogin(credentials: Credentials): Promise<AuthResponse> {
	return postForUser('/auth/user/login', credentials);
}

/**
 * Swaps the refresh cookie for a fresh pair of session cookies.
 *
 * @returns The user the session belongs to.
 * @throws ApiError 401 when there's no valid session.
 */
export function postRefreshToken(): Promise<AuthResponse> {
	return postForUser('/auth/user/refresh');
}

/**
 * Sets a new password with the token from the emailed reset link
 * (`/reset-password/<token>`). Needs no session: the token is the proof.
 * The server then ends every session of the account and signs nobody in.
 *
 * @param token - The token from the link. It works once, for one hour.
 * @param newPassword - The new password, as typed.
 * @throws ApiError 401 `RESET_TOKEN_INVALID` for a token that is unknown,
 * used or expired; 400 with a `PASSWORD_*` code for a password that breaks
 * a rule.
 */
export async function postResetPassword(
	token: string,
	newPassword: string
): Promise<void> {
	await post<unknown>('/auth/user/reset-password', { token, newPassword });
}

/**
 * Marks the account's email as verified, with the token from the emailed
 * link (`/account/verification?token=…`). Needs no session: the token is
 * the proof. So it isn't an RTK Query call, whose wrapper would take a bad
 * link's 401 for an expired session and refresh it.
 *
 * @param token - The token from the link. It works once, for 24 hours.
 * @throws ApiError 401 `VERIFICATION_TOKEN_INVALID` for a token that is
 * unknown, used or expired.
 */
export async function postVerifyEmail(token: string): Promise<void> {
	await post<unknown>('/auth/user/verify-email', { token });
}

/**
 * Asks for a link to reset the password of the account with this email.
 * The server answers the same whether or not there is such an account (so
 * nobody can use it to find out who has one), and sends nothing for an
 * account that has only ever signed in with Google. The request names this
 * app (`app`), so the link opens this app.
 *
 * @param email - The address to send the link to, if it has an account.
 * @throws ApiError 429 after too many requests from this address.
 */
export async function postForgotPassword(email: string): Promise<void> {
	await post<unknown>('/auth/user/forgot-password', { email, app: APP_ID });
}

/**
 * Finishes a Google sign-in: trades the one-time code from the return URL
 * for session cookies.
 *
 * @param loginCode - The code from the return URL; single use, short-lived.
 * @returns The signed-in user.
 * @throws ApiError 401 for an invalid or expired code, 429 after too many
 * attempts.
 */
export function postGoogleExchange(loginCode: string): Promise<AuthResponse> {
	return postForUser('/auth/user/google/exchange', { loginCode });
}

/** Ends the session on the server, which also clears its cookies. */
export async function postLogout(): Promise<void> {
	await post<unknown>('/auth/user/logout');
}
