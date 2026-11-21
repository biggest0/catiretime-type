import { afterEach, describe, expect, it, vi } from 'vitest';

import { AUTH_USER } from '@/constants/keys';
import { APP_ID } from '@/constants/site';
import i18n from '@/i18n/config';
import en from '@/i18n/en/common.json';
import { authErrorMessage } from '@/utils/auth/authErrors';

const user = { id: 'u1', email: 'cat@example.com' };
const RESEND = '/auth/user/resend-verification';
const REFRESH = '/auth/user/refresh';

/**
 * Loads fresh copies of the auth store, the API and the Redux store, as a
 * page load does.
 *
 * @returns The store to dispatch to and the auth endpoints.
 */
async function setup() {
	vi.resetModules();
	const { store } = await import('@/store/store');
	const { authEndpoints } = await import('@/store/api/authEndpoints');
	return { store, endpoints: authEndpoints.endpoints };
}

/**
 * Replaces fetch with a fake server: each path answers with the statuses
 * listed for it, in order, and records what it was sent.
 *
 * @param routes - The statuses to answer, by path.
 * @returns The requests received, in order.
 */
function fakeServer(routes: Record<string, number[]>): Request[] {
	const received: Request[] = [];
	vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
		const request = input instanceof Request ? input : new Request(input);
		received.push(request);
		const path = new URL(request.url).pathname;
		const status = routes[path]?.shift() ?? 404;

		let body: unknown = {
			error: 'Access token required',
			code: 'ACCESS_TOKEN_INVALID',
		};
		if (status === 200) {
			body =
				path === REFRESH ? { user } : { message: 'Verification email sent.' };
		}
		return new Response(JSON.stringify(body), {
			status,
			headers: { 'Content-Type': 'application/json' },
		});
	});
	return received;
}

/** @param requests - What the fake server received. */
const pathsOf = (requests: Request[]) =>
	requests.map((request) => new URL(request.url).pathname);

afterEach(() => {
	vi.restoreAllMocks();
	localStorage.clear();
});

describe('authEndpoints.resendVerification', () => {
	it('asks the server, with the session cookies, to send the email again', async () => {
		const { store, endpoints } = await setup();
		const received = fakeServer({ [RESEND]: [200] });

		await store.dispatch(endpoints.resendVerification.initiate()).unwrap();

		expect(pathsOf(received)).toEqual([RESEND]);
		expect(received[0].method).toBe('POST');
		// the cookies belong to the API's origin: sent only with 'include'
		expect(received[0].credentials).toBe('include');
	});

	it('names this app, so the new link opens it', async () => {
		const { store, endpoints } = await setup();
		const received = fakeServer({ [RESEND]: [200] });

		await store.dispatch(endpoints.resendVerification.initiate()).unwrap();

		expect(received[0].headers.get('Content-Type')).toBe('application/json');
		expect(await received[0].json()).toEqual({ app: APP_ID });
	});

	it('refreshes an expired session and asks again (owner AT1)', async () => {
		// signed in, but the 15-minute access cookie has run out
		localStorage.setItem(AUTH_USER, JSON.stringify(user));
		const { store, endpoints } = await setup();
		const received = fakeServer({ [RESEND]: [401, 200], [REFRESH]: [200] });

		await store.dispatch(endpoints.resendVerification.initiate()).unwrap();

		expect(pathsOf(received)).toEqual([RESEND, REFRESH, RESEND]);
		// the retry is the same request, still naming the app
		expect(await received[2].json()).toEqual({ app: APP_ID });
	});

	it('throws what authErrorMessage reads, when the server is out of reach', async () => {
		const { store, endpoints } = await setup();
		vi.spyOn(globalThis, 'fetch').mockRejectedValue(
			new TypeError('Failed to fetch')
		);

		const failure = await store
			.dispatch(endpoints.resendVerification.initiate())
			.unwrap()
			.catch((error: unknown) => error);

		expect(authErrorMessage(i18n.getFixedT('en'), failure)).toBe(
			en.AUTH.NETWORK_ERROR
		);
	});
});
