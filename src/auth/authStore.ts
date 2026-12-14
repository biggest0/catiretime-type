import {
	ApiError,
	postGoogleExchange,
	postLogin,
	postLogout,
	postRefreshToken,
	postRegister,
} from '@/api/authApi';
import { AUTH_USER, SHARED_SESSION_COOKIE } from '@/constants/keys';
import type { AuthUser } from '@/types/authTypes';

// The session as the app knows it. The real session is the backend's HttpOnly
// cookies, which page code can't read; this store keeps the user they belong
// to, so the UI can show who's signed in. It lives outside React because
// non-React code (the API layer) must refresh it too. Components read it
// through useAuth(). Other tabs of this app keep it in step (followOtherTab).

/** What the store holds. */
export interface AuthState {
	/** The signed-in user, or null. */
	user: AuthUser | null;
	/** Whether a user is signed in, as far as the app knows. */
	isAuthenticated: boolean;
	/** True until the startup check has answered: don't decide anything yet. */
	isLoading: boolean;
}

/**
 * Checks that a value found in storage has the shape of the app's user.
 *
 * @param value - What was saved under `AUTH_USER`, parsed.
 * @returns `true` for an object with a string `id` and `email`, and an
 *   `emailVerified` that's missing (saved before the flag, or not known) or
 *   a boolean.
 */
function isAuthUser(value: unknown): value is AuthUser {
	return (
		typeof value === 'object' &&
		value !== null &&
		'id' in value &&
		typeof value.id === 'string' &&
		'email' in value &&
		typeof value.email === 'string' &&
		(!('emailVerified' in value) || typeof value.emailVerified === 'boolean')
	);
}

/**
 * Reads the text saved under `AUTH_USER`. Never throws.
 *
 * @returns The saved text, or null when there's none or storage is blocked.
 */
function readSavedText(): string | null {
	try {
		return localStorage.getItem(AUTH_USER);
	} catch {
		return null;
	}
}

/**
 * Turns saved text back into the user. Never throws.
 *
 * @param text - What was saved under `AUTH_USER`, or null.
 * @returns The user, or null when there's none, or it's corrupt or not a user.
 */
function parseSavedUser(text: string | null): AuthUser | null {
	if (text === null) return null;
	try {
		const saved: unknown = JSON.parse(text);
		return isAuthUser(saved) ? saved : null;
	} catch {
		return null;
	}
}

/**
 * Saves the user, or removes the saved one. A failure only costs showing the
 * user straight away on the next load, so it's logged, not thrown.
 *
 * @param user - The user to save, or null to remove it.
 */
function saveUser(user: AuthUser | null): void {
	try {
		if (user) localStorage.setItem(AUTH_USER, JSON.stringify(user));
		else localStorage.removeItem(AUTH_USER);
	} catch (error) {
		console.error('Could not save the signed-in user:', error);
	}
}

const savedUser = parseSavedUser(readSavedText());

let state: AuthState = {
	user: savedUser,
	isAuthenticated: savedUser !== null,
	isLoading: true,
};

const listeners = new Set<() => void>();

/**
 * Replaces the state with a new object and tells every subscriber. Always a
 * new object, never a change to the old one: that's how
 * useSyncExternalStore sees that something changed.
 *
 * @param patch - The fields that change.
 */
function setState(patch: Partial<AuthState>): void {
	state = { ...state, ...patch };
	listeners.forEach((listener) => listener());
}

/**
 * Records a signed-in user. The server has already set the cookies.
 *
 * @param user - The user the server returned.
 */
function signIn(user: AuthUser): void {
	saveUser(user);
	setState({ user, isAuthenticated: true });
}

/** Forgets the signed-in user. */
function signOut(): void {
	saveUser(null);
	setState({ user: null, isAuthenticated: false });
}

/**
 * Follows a sign-in or sign-out in another tab of this app. The browser
 * shares the session cookies between tabs, so a session started or ended in
 * one is started or ended in all. The browser sends `storage` to every other
 * tab when one changes the saved user, never to the tab that changed it.
 * Saves nothing: that tab already has.
 *
 * @param event - The browser's notice of the change.
 */
function followOtherTab(event: StorageEvent): void {
	// another key, or a clear() of all storage (no key), which says nothing
	// about the session: its cookies are still there
	if (event.key !== AUTH_USER) return;

	if (event.newValue === null) {
		setState({ user: null, isAuthenticated: false });
		return;
	}
	// a value that isn't a user leaves this tab as it is
	const user = parseSavedUser(event.newValue);
	if (user) setState({ user, isAuthenticated: true });
}

window.addEventListener('storage', followOtherTab);

/**
 * Whether a session might exist, so startup should check. Page code can't see
 * the HttpOnly session cookies, so the backend sets a readable hint beside
 * them (`SHARED_SESSION_COOKIE`) on every Çatire app's host, and clears it at
 * sign-out: a visitor who signed in on another Çatire app has it too.
 *
 * @returns `true` when the hint is there, or when cookies can't be read (a
 *   sandboxed frame throws): checking costs one request, while skipping would
 *   show a signed-in visitor signed out.
 */
function hasSessionHint(): boolean {
	try {
		return document.cookie.split(';').some((cookie) => {
			const [name, value] = cookie.trim().split('=');
			return name === SHARED_SESSION_COOKIE && Boolean(value);
		});
	} catch {
		return true;
	}
}

/** The refresh in progress, shared by everyone who asks meanwhile. */
let inflightRefresh: Promise<boolean> | null = null;

/**
 * How long to wait before asking again after a refused refresh: long enough
 * for the answer that won the race to have set its new cookie.
 */
export const REFRESH_RETRY_DELAY_MS = 300;

/**
 * Whether the server said there's no valid session.
 *
 * @param error - What a refresh threw.
 * @returns `true` for a 401. Offline, a server error or an answer without a
 *   user say nothing about the session.
 */
function isNoSession(error: unknown): boolean {
	return error instanceof ApiError && error.status === 401;
}

/**
 * Asks the server for fresh session cookies, and once more after a refusal.
 * Two tabs, or this app and another Çatire app, can send the same refresh
 * cookie at once: the server renews the session for the first and refuses
 * the second, whose browser holds the first one's new cookie a moment later.
 * The same cookie refused twice means the session really ended.
 *
 * @returns The server's answer: the user.
 * @throws What the last request threw.
 */
async function postRefreshWithRetry(): ReturnType<typeof postRefreshToken> {
	try {
		return await postRefreshToken();
	} catch (error) {
		if (!isNoSession(error)) throw error;
		await new Promise((resolve) => setTimeout(resolve, REFRESH_RETRY_DELAY_MS));
		return postRefreshToken();
	}
}

/**
 * Asks the server for fresh session cookies.
 *
 * @returns `true` when the session is valid now.
 */
async function performRefresh(): Promise<boolean> {
	// what was saved when the refresh left, to tell whether another tab
	// signed in or out while it was out
	const savedBefore = readSavedText();
	try {
		const { user } = await postRefreshWithRetry();
		signIn(user);
		return true;
	} catch (error) {
		// Only "no session" signs out; anything else keeps the visitor as they
		// were. Not when another tab changed the saved user meanwhile: a
		// sign-in there set new cookies after this request left with the old
		// one, so the refusal is out of date (and that tab's change already
		// reached this one). A success needs no such check: its answer brings
		// new cookies.
		if (isNoSession(error) && readSavedText() === savedBefore) signOut();
		return false;
	}
}

/**
 * Refreshes the session. Callers that ask while a refresh is in progress get
 * the same answer: the server replaces the refresh cookie on every refresh,
 * so a second request with the old cookie would be refused.
 *
 * @returns `true` when the session is valid now. On `false`, the store has
 * already signed out if the server said there's no session.
 */
function refresh(): Promise<boolean> {
	if (!inflightRefresh) {
		inflightRefresh = performRefresh().finally(() => {
			inflightRefresh = null;
		});
	}
	return inflightRefresh;
}

/**
 * Waits for a refresh that's already on its way. Sign-in and sign-out call
 * it before sending their own request, so the two never overlap. Overlapping
 * answers can arrive in either order: a refresh sent before a sign-in is
 * refused, and that late "no session" would sign the visitor out again; a
 * refresh answered after a sign-out would sign them back in. It matters most
 * at startup, when the session check runs on every page load, including the
 * page a Google sign-in returns to.
 */
async function waitForRefresh(): Promise<void> {
	// never rejects: performRefresh() turns every failure into `false`
	if (inflightRefresh) await inflightRefresh;
}

/**
 * Checks the session once at startup. Call it once per page load, from
 * main.tsx; `isLoading` stays true until it has answered.
 */
async function bootstrap(): Promise<void> {
	try {
		if (hasSessionHint()) await refresh();
		// No hint: the visitor signed out on some Çatire app, or never signed
		// in, or the session ran out. A user saved here is out of date.
		else signOut();
	} finally {
		setState({ isLoading: false });
	}
}

/**
 * Signs in with email and password.
 *
 * @param email - The account's email.
 * @param password - The account's password.
 * @throws ApiError from the server, for the page to turn into a message.
 */
async function login(email: string, password: string): Promise<void> {
	await waitForRefresh();
	const { user } = await postLogin({ email, password });
	signIn(user);
}

/**
 * Creates an account and signs it in.
 *
 * @param email - The new account's email.
 * @param password - The new account's password.
 * @throws ApiError from the server, for the page to turn into a message.
 */
async function register(email: string, password: string): Promise<void> {
	await waitForRefresh();
	const { user } = await postRegister({ email, password });
	signIn(user);
}

/**
 * Finishes a Google sign-in.
 *
 * @param loginCode - The one-time code from the Google return URL.
 * @throws ApiError from the server, for the page to turn into a message.
 */
async function loginWithGoogle(loginCode: string): Promise<void> {
	await waitForRefresh();
	const { user } = await postGoogleExchange(loginCode);
	signIn(user);
}

/**
 * Signs out, once the server has ended the session. Only the server can:
 * the session cookies are HttpOnly, out of page code's reach, and the
 * server clears them in its answer. Signing out here without that answer
 * would show the visitor signed out while the next page load signs them
 * back in (owner BM1).
 *
 * @throws When the server didn't end the session: fetch's TypeError (out of
 * reach), or an ApiError for any answer but the logout's own 400 (a 503
 * from the platform while the server wakes, a 429 from the rate limit,
 * which answers before the logout runs, a 500). The visitor stays signed
 * in, for the page to say so.
 */
async function logout(): Promise<void> {
	// after a refresh on its way, so the server ends the session that
	// refresh just renewed, not the one it replaced
	await waitForRefresh();
	try {
		await postLogout();
	} catch (error) {
		// a 400 is the logout saying there was no valid session to end: it
		// has cleared the cookies too, so there's nothing left to sign out of
		const noSessionToEnd = error instanceof ApiError && error.status === 400;
		if (!noSessionToEnd) throw error;
	}
	signOut();
}

/**
 * Asks the server for the user again, after something changed it there (the
 * emailed link verified the email). Never throws, and asks nothing when
 * nobody is signed in.
 *
 * Not plain `refresh()`: that shares a refresh already on its way, whose
 * answer may be from before the change (the startup check, on a page opened
 * from the email). This waits for it, then sends its own.
 */
async function refreshUser(): Promise<void> {
	await waitForRefresh();
	// nobody to ask about, or the refresh just waited for signed them out
	if (!state.isAuthenticated) return;
	await refresh();
}

/**
 * Returns the current state: the same object until something changes.
 *
 * @returns The current state.
 */
function getState(): AuthState {
	return state;
}

/**
 * Calls `listener` after every change.
 *
 * @param listener - The function to call.
 * @returns A function that stops the calls.
 */
function subscribe(listener: () => void): () => void {
	listeners.add(listener);
	return () => {
		listeners.delete(listener);
	};
}

/**
 * The one session store, shared by components (through useAuth) and the
 * API layer.
 */
export const authStore = {
	getState,
	subscribe,
	bootstrap,
	refresh,
	login,
	register,
	loginWithGoogle,
	logout,
	refreshUser,
};
