// Shapes exchanged with the backend's auth endpoints. Tokens never appear
// here: they travel as HttpOnly cookies that page code can't read.

/**
 * The signed-in user, mapped from the backend's answer
 * (`mapDTOtoAuthUser`).
 */
export interface AuthUser {
	id: string;
	email: string;
	/**
	 * Whether the email has been verified. Missing when the backend didn't
	 * say (one older than the flag): unknown, so show nothing.
	 */
	emailVerified?: boolean;
}

/** What register and login send. */
export interface Credentials {
	email: string;
	password: string;
}

/** What register, login, refresh and the Google exchange return. */
export interface AuthResponse {
	user: AuthUser;
}
