import { afterEach, describe, expect, it, vi } from 'vitest';

import { REFRESH_RETRY_DELAY_MS } from '@/auth/authStore';
import { AUTH_USER, SHARED_SESSION_COOKIE } from '@/constants/keys';

const user = { id: 'u1', email: 'cat@example.com' };

/** The backend's answer to a refresh with no valid session. */
const NO_SESSION = { error: 'No session', code: 'SESSION_INVALID' };

/**
 * Loads a fresh copy of the store, as a page load does: it reads the saved
 * user when its file first runs.
 *
 * @returns The new copy's `authStore`.
 */
async function loadStore() {
	vi.resetModules();
	const { authStore } = await import('@/auth/authStore');
	return authStore;
}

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
 * Saves a user the way a sign-in on an earlier visit would have.
 *
 * @param value - What to save under `AUTH_USER`.
 */
function saveUser(value: unknown) {
	localStorage.setItem(AUTH_USER, JSON.stringify(value));
}

/**
 * Stubs `fetch` so the refresh call hangs, like a slow server, until the
 * test answers it. Every other call is answered at once.
 *
 * @param otherAnswer - Builds the answer for every call but the refresh.
 * @returns `calls`, the paths requested so far, in order, and
 *   `answerRefresh`, which answers the hanging refresh.
 */
function holdRefresh(otherAnswer: () => Response) {
	const calls: string[] = [];
	let resolveRefresh: (response: Response) => void = () => {};

	vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
		const path = new URL(String(input)).pathname;
		calls.push(path);
		if (path === '/auth/user/refresh') {
			return new Promise<Response>((resolve) => {
				resolveRefresh = resolve;
			});
		}
		return Promise.resolve(otherAnswer());
	});

	return {
		calls,
		answerRefresh: (response: Response) => resolveRefresh(response),
	};
}

/**
 * Sets the backend's session hint cookie, as a sign-in on any Çatire app
 * does, so the startup check asks the server.
 */
function giveSessionHint() {
	document.cookie = `${SHARED_SESSION_COOKIE}=1`;
}

/** Removes every cookie the test set, so the next test starts without any. */
function clearCookies() {
	for (const cookie of document.cookie.split(';')) {
		const name = cookie.split('=')[0].trim();
		if (name) document.cookie = `${name}=; max-age=0`;
	}
}

/** Lets everything that can run now run, before the test looks. */
function settle(): Promise<void> {
	return new Promise((resolve) => setTimeout(resolve, 0));
}

/**
 * Does what another tab of the app does to storage: changes it, then the
 * browser tells this tab with a `storage` event (never the tab that saved).
 *
 * @param newValue - The text the other tab saved, or null when it removed it.
 * @param key - The key it changed: `AUTH_USER` by default, another key, or
 *   null for a `clear()` of all storage.
 */
function otherTabSaves(
	newValue: string | null,
	key: string | null = AUTH_USER
) {
	if (key === null) localStorage.clear();
	else if (newValue === null) localStorage.removeItem(key);
	else localStorage.setItem(key, newValue);

	window.dispatchEvent(
		new StorageEvent('storage', { key, newValue, storageArea: localStorage })
	);
}

afterEach(() => {
	vi.restoreAllMocks();
	localStorage.clear();
	clearCookies();
});

describe('authStore on load', () => {
	it('starts signed out and loading when nothing is saved', async () => {
		const authStore = await loadStore();

		expect(authStore.getState()).toEqual({
			user: null,
			isAuthenticated: false,
			isLoading: true,
		});
	});

	it('starts from the saved user', async () => {
		saveUser(user);

		const authStore = await loadStore();

		expect(authStore.getState()).toMatchObject({ user, isAuthenticated: true });
	});

	it('starts from a saved user with their verified status', async () => {
		saveUser({ ...user, emailVerified: false });

		const authStore = await loadStore();

		expect(authStore.getState().user).toEqual({
			...user,
			emailVerified: false,
		});
	});

	it.each([
		['a user without an id', JSON.stringify({ email: user.email })],
		[
			'a user whose emailVerified is not a boolean',
			JSON.stringify({ ...user, emailVerified: 'yes' }),
		],
		['corrupt JSON', '{not json'],
	])('ignores a saved value that is %s', async (_label, raw) => {
		localStorage.setItem(AUTH_USER, raw);

		const authStore = await loadStore();

		expect(authStore.getState().isAuthenticated).toBe(false);
	});
});

describe('authStore sign-in and sign-out', () => {
	it('saves the user on login and tells subscribers', async () => {
		const authStore = await loadStore();
		const listener = vi.fn();
		authStore.subscribe(listener);
		vi.spyOn(globalThis, 'fetch').mockResolvedValue(
			jsonResponse({ user }, 200)
		);

		await authStore.login(user.email, 'pw');

		expect(authStore.getState()).toMatchObject({ user, isAuthenticated: true });
		expect(JSON.parse(localStorage.getItem(AUTH_USER)!)).toEqual(user);
		expect(listener).toHaveBeenCalled();
	});

	it.each([
		['the server ends the session', jsonResponse({ message: 'ok' }, 200)],
		// no valid session to end: the backend has cleared the cookies too
		[
			'the server says there was no session to end',
			jsonResponse({ error: 'No session', code: 'SESSION_INVALID' }, 400),
		],
	])('signs out when %s', async (_label, answer) => {
		saveUser(user);
		const authStore = await loadStore();
		vi.spyOn(globalThis, 'fetch').mockResolvedValue(answer);

		await authStore.logout();

		expect(authStore.getState()).toMatchObject({
			user: null,
			isAuthenticated: false,
		});
		expect(localStorage.getItem(AUTH_USER)).toBeNull();
	});

	// Only the server can clear the HttpOnly session cookies. Signing out
	// here without it would show "Log In" while the next page load signs
	// the visitor back in (plan 2.7, S1; owner BM1)
	it.each([
		['the server is out of reach', () => Promise.reject(new TypeError('x'))],
		[
			"the platform answers for a server that's waking (503)",
			() =>
				Promise.resolve(new Response('Service Unavailable', { status: 503 })),
		],
		[
			'the rate limit answers before the logout runs (429)',
			() =>
				Promise.resolve(
					jsonResponse({ error: 'Too many', code: 'RATE_LIMITED' }, 429)
				),
		],
		[
			"the server fails, so it can't be told what it did (500)",
			() =>
				Promise.resolve(
					jsonResponse({ error: 'Oops', code: 'INTERNAL_ERROR' }, 500)
				),
		],
	])(
		'stays signed in and throws when %s (owner BM1)',
		async (_label, answer) => {
			saveUser(user);
			const authStore = await loadStore();
			vi.spyOn(globalThis, 'fetch').mockImplementation(answer);

			await expect(authStore.logout()).rejects.toThrow();

			expect(authStore.getState()).toMatchObject({
				user,
				isAuthenticated: true,
			});
			expect(JSON.parse(localStorage.getItem(AUTH_USER)!)).toEqual(user);
		}
	);

	it('keeps the same state object until something changes', async () => {
		// useSyncExternalStore re-renders whenever this object changes, and
		// loops forever if it changes on every read
		const authStore = await loadStore();

		expect(authStore.getState()).toBe(authStore.getState());
	});
});

describe('authStore.refresh', () => {
	it('makes one request when asked twice at once', async () => {
		const authStore = await loadStore();
		const fetchStub = vi
			.spyOn(globalThis, 'fetch')
			.mockResolvedValue(jsonResponse({ user }, 200));

		const results = await Promise.all([
			authStore.refresh(),
			authStore.refresh(),
		]);

		expect(results).toEqual([true, true]);
		expect(fetchStub).toHaveBeenCalledTimes(1);
	});

	it('signs out when the server says twice there is no session (401)', async () => {
		saveUser(user);
		const authStore = await loadStore();
		const fetchStub = vi
			.spyOn(globalThis, 'fetch')
			.mockImplementation(() => Promise.resolve(jsonResponse(NO_SESSION, 401)));

		expect(await authStore.refresh()).toBe(false);
		expect(fetchStub).toHaveBeenCalledTimes(2);
		expect(authStore.getState().isAuthenticated).toBe(false);
		expect(localStorage.getItem(AUTH_USER)).toBeNull();
	});

	it.each([
		['the server is unreachable', () => Promise.reject(new TypeError('x'))],
		[
			'the server fails (500)',
			() => Promise.resolve(jsonResponse({ error: 'Unexpected' }, 500)),
		],
	])('stays signed in, and asks only once, when %s', async (_label, answer) => {
		saveUser(user);
		const authStore = await loadStore();
		const fetchStub = vi.spyOn(globalThis, 'fetch').mockImplementation(answer);

		expect(await authStore.refresh()).toBe(false);
		expect(fetchStub).toHaveBeenCalledOnce();
		expect(authStore.getState()).toMatchObject({ user, isAuthenticated: true });
		expect(localStorage.getItem(AUTH_USER)).not.toBeNull();
	});

	it('signs nobody in when a successful answer holds no user', async () => {
		const authStore = await loadStore();
		vi.spyOn(globalThis, 'fetch').mockImplementation(() =>
			Promise.resolve(jsonResponse({}, 200))
		);

		expect(await authStore.refresh()).toBe(false);
		expect(authStore.getState()).toMatchObject({
			user: null,
			isAuthenticated: false,
		});
		expect(localStorage.getItem(AUTH_USER)).toBeNull();
	});

	it('keeps the signed-in user when a successful answer holds no user', async () => {
		saveUser(user);
		const authStore = await loadStore();
		vi.spyOn(globalThis, 'fetch').mockImplementation(() =>
			Promise.resolve(jsonResponse({ user: { name: 'cat' } }, 200))
		);

		// not a "no session" answer, so nothing is known about the session
		expect(await authStore.refresh()).toBe(false);
		expect(authStore.getState()).toMatchObject({ user, isAuthenticated: true });
		expect(localStorage.getItem(AUTH_USER)).toBe(JSON.stringify(user));
	});
});

// Two tabs, or this app and Çatire Time, can send the same refresh cookie at
// once. The server renews the session for the first and refuses the second
// (the first deleted the old cookie's token), but by the time the second
// asks again, the browser holds the first one's new cookie.
describe('authStore.refresh after a refusal', () => {
	afterEach(() => {
		vi.useRealTimers();
	});

	it('asks once more, and keeps the session when the second try works', async () => {
		saveUser(user);
		const authStore = await loadStore();
		const { calls, answerRefresh } = holdRefresh(() => jsonResponse({}, 200));

		const refreshing = authStore.refresh();
		await settle();
		answerRefresh(jsonResponse(NO_SESSION, 401));
		await settle();
		// still signed in while it waits: the refusal may be the race's
		expect(authStore.getState()).toMatchObject({ user, isAuthenticated: true });
		expect(localStorage.getItem(AUTH_USER)).toBe(JSON.stringify(user));

		await vi.waitFor(() => expect(calls).toHaveLength(2));
		answerRefresh(jsonResponse({ user }, 200));

		expect(await refreshing).toBe(true);
		expect(calls).toEqual(['/auth/user/refresh', '/auth/user/refresh']);
		expect(authStore.getState()).toMatchObject({ user, isAuthenticated: true });
	});

	it('waits REFRESH_RETRY_DELAY_MS before asking again', async () => {
		vi.useFakeTimers();
		const authStore = await loadStore();
		const { calls, answerRefresh } = holdRefresh(() => jsonResponse({}, 200));

		const refreshing = authStore.refresh();
		await vi.advanceTimersByTimeAsync(0);
		answerRefresh(jsonResponse(NO_SESSION, 401));
		await vi.advanceTimersByTimeAsync(REFRESH_RETRY_DELAY_MS - 1);
		expect(calls).toHaveLength(1);

		await vi.advanceTimersByTimeAsync(1);
		expect(calls).toHaveLength(2);

		answerRefresh(jsonResponse(NO_SESSION, 401));
		expect(await refreshing).toBe(false);
	});

	it('shares the second try with anyone who asks while it waits', async () => {
		const authStore = await loadStore();
		const { calls, answerRefresh } = holdRefresh(() => jsonResponse({}, 200));

		const first = authStore.refresh();
		await settle();
		answerRefresh(jsonResponse(NO_SESSION, 401));
		await settle();
		// asked during the wait, as the API layer or a sign-in would
		const second = authStore.refresh();

		await vi.waitFor(() => expect(calls).toHaveLength(2));
		answerRefresh(jsonResponse({ user }, 200));

		expect(await Promise.all([first, second])).toEqual([true, true]);
		expect(calls).toHaveLength(2);
	});
});

// The browser shares the session cookies between tabs, so a session started
// or ended in one tab is started or ended in every tab (plan 5.2).
describe('authStore and other tabs of the app', () => {
	it('signs in when another tab signs in, and tells subscribers', async () => {
		const authStore = await loadStore();
		const listener = vi.fn();
		authStore.subscribe(listener);

		otherTabSaves(JSON.stringify(user));

		expect(authStore.getState()).toMatchObject({ user, isAuthenticated: true });
		expect(listener).toHaveBeenCalled();
	});

	it('signs out when another tab signs out', async () => {
		saveUser(user);
		const authStore = await loadStore();

		otherTabSaves(null);

		expect(authStore.getState()).toMatchObject({
			user: null,
			isAuthenticated: false,
		});
	});

	it('takes the user another tab asked the server for again', async () => {
		// the emailed link verified the email in the other tab
		saveUser({ ...user, emailVerified: false });
		const authStore = await loadStore();

		otherTabSaves(JSON.stringify({ ...user, emailVerified: true }));

		expect(authStore.getState().user).toEqual({ ...user, emailVerified: true });
	});

	it.each([
		['another key removed', null, 'appSetting'],
		// a clear() says nothing about the session: its cookies are still there
		['all storage cleared', null, null],
		['a value that is not a user', JSON.stringify({ email: 'x' }), AUTH_USER],
		['corrupt JSON', '{not json', AUTH_USER],
	])(
		'stays as it was when another tab leaves %s',
		async (_label, newValue, key) => {
			saveUser(user);
			const authStore = await loadStore();

			otherTabSaves(newValue, key);

			expect(authStore.getState()).toMatchObject({
				user,
				isAuthenticated: true,
			});
		}
	);

	it('keeps a sign-in another tab made while a refused refresh was out', async () => {
		saveUser(user);
		const authStore = await loadStore();
		const { calls, answerRefresh } = holdRefresh(() => jsonResponse({}, 200));
		const newUser = { id: 'u2', email: 'kitten@example.com' };

		const refreshing = authStore.refresh();
		await settle();
		answerRefresh(jsonResponse(NO_SESSION, 401));
		await vi.waitFor(() => expect(calls).toHaveLength(2));
		// the second try left with the old cookie; then another tab signs in,
		// and the browser holds that sign-in's new cookie
		otherTabSaves(JSON.stringify(newUser));
		answerRefresh(jsonResponse(NO_SESSION, 401));

		expect(await refreshing).toBe(false);
		// the refusal is older than the sign-in: it wipes nothing
		expect(authStore.getState()).toMatchObject({
			user: newUser,
			isAuthenticated: true,
		});
		expect(JSON.parse(localStorage.getItem(AUTH_USER)!)).toEqual(newUser);
	});
});

describe('authStore.bootstrap', () => {
	it('takes the user from the server, then stops loading', async () => {
		giveSessionHint();
		const authStore = await loadStore();
		vi.spyOn(globalThis, 'fetch').mockResolvedValue(
			jsonResponse({ user }, 200)
		);

		await authStore.bootstrap();

		expect(authStore.getState()).toEqual({
			user,
			isAuthenticated: true,
			isLoading: false,
		});
	});

	it('stops loading when there is no session', async () => {
		giveSessionHint();
		saveUser(user);
		const authStore = await loadStore();
		vi.spyOn(globalThis, 'fetch').mockImplementation(() =>
			Promise.resolve(jsonResponse(NO_SESSION, 401))
		);

		await authStore.bootstrap();

		expect(authStore.getState()).toEqual({
			user: null,
			isAuthenticated: false,
			isLoading: false,
		});
	});
});

// The backend sets a readable hint cookie beside the session's HttpOnly
// ones, on every Çatire app's host, and clears it at sign-out (plan 5.2).
describe('authStore.bootstrap and the session hint', () => {
	it('asks nothing without the hint, and stops loading signed out', async () => {
		const authStore = await loadStore();
		const fetchStub = vi.spyOn(globalThis, 'fetch');

		await authStore.bootstrap();

		expect(fetchStub).not.toHaveBeenCalled();
		expect(authStore.getState()).toEqual({
			user: null,
			isAuthenticated: false,
			isLoading: false,
		});
	});

	it('forgets a saved user when the hint is gone', async () => {
		// signed out on another Çatire app, or the session's time ran out:
		// either way the backend's hint is gone and the saved user is stale
		saveUser(user);
		const authStore = await loadStore();
		const fetchStub = vi.spyOn(globalThis, 'fetch');

		await authStore.bootstrap();

		expect(fetchStub).not.toHaveBeenCalled();
		expect(authStore.getState()).toMatchObject({
			user: null,
			isAuthenticated: false,
		});
		expect(localStorage.getItem(AUTH_USER)).toBeNull();
	});

	it('finds the hint among other cookies', async () => {
		document.cookie = 'theme=dark';
		giveSessionHint();
		document.cookie = 'other=1';
		const authStore = await loadStore();
		const fetchStub = vi
			.spyOn(globalThis, 'fetch')
			.mockResolvedValue(jsonResponse({ user }, 200));

		await authStore.bootstrap();

		expect(fetchStub).toHaveBeenCalledOnce();
		expect(authStore.getState().user).toEqual(user);
	});

	it.each([
		['a longer name', `${SHARED_SESSION_COOKIE}_old=1`],
		['a name ending in it', `x${SHARED_SESSION_COOKIE}=1`],
		['no value', `${SHARED_SESSION_COOKIE}=`],
	])('takes no cookie with %s for the hint', async (_label, cookie) => {
		document.cookie = cookie;
		const authStore = await loadStore();
		const fetchStub = vi.spyOn(globalThis, 'fetch');

		await authStore.bootstrap();

		expect(fetchStub).not.toHaveBeenCalled();
	});

	it('asks the server when the cookies cannot be read', async () => {
		// a sandboxed frame throws on document.cookie: check, as without the
		// hint, rather than show a possibly signed-in visitor signed out
		vi.spyOn(document, 'cookie', 'get').mockImplementation(() => {
			throw new DOMException('Cookies are blocked', 'SecurityError');
		});
		const authStore = await loadStore();
		const fetchStub = vi
			.spyOn(globalThis, 'fetch')
			.mockResolvedValue(jsonResponse({ user }, 200));

		await authStore.bootstrap();

		expect(fetchStub).toHaveBeenCalledOnce();
		expect(authStore.getState().user).toEqual(user);
	});
});

describe('authStore: sign-in and sign-out wait for a refresh on its way', () => {
	it('keeps a sign-in made while the startup check is still out', async () => {
		giveSessionHint();
		const authStore = await loadStore();
		const { calls, answerRefresh } = holdRefresh(() =>
			jsonResponse({ user }, 200)
		);

		const startup = authStore.bootstrap();
		const login = authStore.login(user.email, 'pw');
		await settle();
		// the login isn't sent while the check is out
		expect(calls).toEqual(['/auth/user/refresh']);

		// the check was sent before the sign-in, so the server refuses it, and
		// its second try too. If they came after the login's answer, they
		// would sign the visitor out
		answerRefresh(jsonResponse(NO_SESSION, 401));
		await vi.waitFor(() => expect(calls).toHaveLength(2));
		// still not sent: the login waits for the second try as well
		expect(calls).toEqual(['/auth/user/refresh', '/auth/user/refresh']);
		answerRefresh(jsonResponse(NO_SESSION, 401));
		await Promise.all([startup, login]);

		expect(calls).toEqual([
			'/auth/user/refresh',
			'/auth/user/refresh',
			'/auth/user/login',
		]);
		expect(authStore.getState()).toMatchObject({ user, isAuthenticated: true });
		expect(JSON.parse(localStorage.getItem(AUTH_USER)!)).toEqual(user);
	});

	it('stays signed out when a refresh was on its way at sign-out', async () => {
		saveUser(user);
		const authStore = await loadStore();
		const { calls, answerRefresh } = holdRefresh(() =>
			jsonResponse({ message: 'Logged out successfully' }, 200)
		);

		const refreshing = authStore.refresh();
		const logout = authStore.logout();
		await settle();
		// the sign-out isn't sent while the refresh is out
		expect(calls).toEqual(['/auth/user/refresh']);

		// the refresh succeeds. If this answer came after the sign-out's, it
		// would sign the visitor back in
		answerRefresh(jsonResponse({ user }, 200));
		await Promise.all([refreshing, logout]);

		expect(calls).toEqual(['/auth/user/refresh', '/auth/user/logout']);
		expect(authStore.getState()).toMatchObject({
			user: null,
			isAuthenticated: false,
		});
		expect(localStorage.getItem(AUTH_USER)).toBeNull();
	});
});

describe('authStore.refreshUser', () => {
	it('waits for a refresh on its way, then asks again', async () => {
		giveSessionHint();
		saveUser({ ...user, emailVerified: false });
		const authStore = await loadStore();
		const { calls, answerRefresh } = holdRefresh(() => jsonResponse({}, 200));

		// the startup check is out when the emailed link verifies the email
		const startup = authStore.bootstrap();
		const asking = authStore.refreshUser();
		await settle();
		// not shared with the check, whose answer may be from before
		expect(calls).toEqual(['/auth/user/refresh']);

		answerRefresh(
			jsonResponse({ user: { ...user, email_verified: false } }, 200)
		);
		await settle();
		expect(calls).toEqual(['/auth/user/refresh', '/auth/user/refresh']);

		answerRefresh(
			jsonResponse({ user: { ...user, email_verified: true } }, 200)
		);
		await Promise.all([startup, asking]);

		expect(authStore.getState().user).toEqual({ ...user, emailVerified: true });
	});

	it('asks nothing when nobody is signed in', async () => {
		const authStore = await loadStore();
		const fetchStub = vi.spyOn(globalThis, 'fetch');

		await authStore.refreshUser();

		expect(fetchStub).not.toHaveBeenCalled();
	});

	it('asks nothing when the refresh it waited for signed the visitor out', async () => {
		giveSessionHint();
		saveUser(user);
		const authStore = await loadStore();
		const { calls, answerRefresh } = holdRefresh(() => jsonResponse({}, 200));

		const startup = authStore.bootstrap();
		const asking = authStore.refreshUser();
		await settle();
		// the check is refused, and its second try too
		answerRefresh(jsonResponse(NO_SESSION, 401));
		await vi.waitFor(() => expect(calls).toHaveLength(2));
		answerRefresh(jsonResponse(NO_SESSION, 401));
		await Promise.all([startup, asking]);

		expect(calls).toEqual(['/auth/user/refresh', '/auth/user/refresh']);
		expect(authStore.getState().isAuthenticated).toBe(false);
	});
});
