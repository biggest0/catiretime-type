/**
 * What the login page passes to the forgot-password page when the visitor
 * follows its "Forgot password?" link: the email already typed there, so
 * the form starts filled in (owner AZ1).
 */
export interface ResetPasswordPageState {
	email?: string;
}

/**
 * Reads the email the login page passed on.
 *
 * @param state - The location's state: anything, from any page.
 * @returns The email, or '' when there's none or it isn't text.
 */
export function emailFromResetPageState(state: unknown): string {
	if (
		typeof state === 'object' &&
		state !== null &&
		'email' in state &&
		typeof state.email === 'string'
	) {
		return state.email;
	}
	return '';
}
