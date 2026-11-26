import { useSyncExternalStore } from 'react';
import { vi, type Mock } from 'vitest';

import { useAuth } from '@/hooks/useAuth';
import type { AuthUser } from '@/types/authTypes';

/** What `useAuth()` returns. */
type Auth = ReturnType<typeof useAuth>;

/** The user `signIn()` signs in, unless a test gives its own. */
export const FAKE_USER: AuthUser = { id: 'u1', email: 'cat@example.com' };

/** What a test sets: the store's state (`isAuthenticated` follows `user`). */
interface FakeSessionState {
	user: AuthUser | null;
	isLoading: boolean;
}

/** A fake session, and the spies its `useAuth` hands out. */
export interface FakeSession {
	login: Mock<Auth['login']>;
	register: Mock<Auth['register']>;
	loginWithGoogle: Mock<Auth['loginWithGoogle']>;
	logout: Mock<Auth['logout']>;
	refreshUser: Mock<Auth['refreshUser']>;
	/**
	 * Changes the session, and re-renders what reads it, as the real store
	 * does. Wrap it in `act()` while something is rendered.
	 */
	set: (patch: Partial<FakeSessionState>) => void;
	/** Signs in `FAKE_USER`, or the user given. */
	signIn: (user?: AuthUser) => void;
	/**
	 * Back to the start: signed out, the startup check answered, each spy
	 * reset and resolving, and `useAuth` answering from this fake. Call it
	 * in `beforeEach`.
	 */
	reset: () => void;
}

/**
 * A stand-in for the session store, for component tests: `useAuth` reads
 * it as the real hook reads the real store (`useSyncExternalStore`), so a
 * change made while a page is shown re-renders it at once. A sign-in that
 * lands before the page's own request returns (registering) or a sign-out
 * while a guarded page is shown reach the page in the order they do in the
 * app; a plain object would only be seen at the page's next render of its
 * own. Every `useAuth` function is a spy, so adding one to `useAuth` takes
 * one line here.
 *
 * The test file mocks the hook itself (vi.mock is hoisted only in the file
 * that calls it):
 *
 * ```ts
 * vi.mock('@/hooks/useAuth');
 * const session = fakeSession();
 * beforeEach(() => session.reset());
 * // then, per test: session.signIn(), session.set({ isLoading: true }),
 * // session.logout.mockRejectedValue(…)
 * ```
 *
 * @returns The fake: its spies, and functions to change it.
 */
export function fakeSession(): FakeSession {
	let state: FakeSessionState = { user: null, isLoading: false };
	const listeners = new Set<() => void>();

	const spies = {
		login: vi.fn<Auth['login']>(),
		register: vi.fn<Auth['register']>(),
		loginWithGoogle: vi.fn<Auth['loginWithGoogle']>(),
		logout: vi.fn<Auth['logout']>(),
		refreshUser: vi.fn<Auth['refreshUser']>(),
	};

	/** @param patch - What changes. */
	const set = (patch: Partial<FakeSessionState>) => {
		state = { ...state, ...patch };
		listeners.forEach((listener) => listener());
	};

	/**
	 * @param listener - Called on every change.
	 * @returns A function that stops the calls.
	 */
	const subscribe = (listener: () => void) => {
		listeners.add(listener);
		return () => {
			listeners.delete(listener);
		};
	};

	/**
	 * The fake `useAuth`.
	 *
	 * @returns What the real hook returns, from this fake's state.
	 */
	function useFakeAuth(): Auth {
		const { user, isLoading } = useSyncExternalStore(subscribe, () => state);
		return { user, isAuthenticated: user !== null, isLoading, ...spies };
	}

	return {
		...spies,
		set,
		signIn: (user = FAKE_USER) => set({ user }),
		reset() {
			if (!vi.isMockFunction(useAuth)) {
				throw new Error(
					"fakeSession needs vi.mock('@/hooks/useAuth') in the test file"
				);
			}
			Object.values(spies).forEach((spy) =>
				spy.mockReset().mockResolvedValue(undefined)
			);
			set({ user: null, isLoading: false });
			vi.mocked(useAuth).mockImplementation(useFakeAuth);
		},
	};
}
