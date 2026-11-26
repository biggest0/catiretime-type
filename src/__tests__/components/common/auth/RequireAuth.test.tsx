import { act, screen } from '@testing-library/react';
import { useSyncExternalStore } from 'react';
import {
	Route,
	Routes,
	useLocation,
	useNavigationType,
} from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import { RequireAuth } from '@/components/common/auth/RequireAuth';
import { PAGE_ROUTES } from '@/constants/routes';
import { useAuth } from '@/hooks/useAuth';
import en from '@/i18n/en/common.json';
import { readLoginPageState } from '@/utils/auth/loginReturn';

// the session comes from a fake useAuth, below
vi.mock('@/hooks/useAuth');

/** The two facts the guard reads. */
interface FakeSession {
	isLoading: boolean;
	isAuthenticated: boolean;
}

/**
 * A stand-in for the session store. Like the real one, it re-renders what
 * reads it when it changes, so a sign-out while the page is shown reaches
 * the guard as it would in the app.
 */
const session = (() => {
	let state: FakeSession = { isLoading: false, isAuthenticated: false };
	const listeners = new Set<() => void>();
	return {
		get: () => state,
		/** @param patch - What changes. */
		set(patch: Partial<FakeSession>) {
			state = { ...state, ...patch };
			listeners.forEach((listener) => listener());
		},
		/** @param listener - Called on every change. */
		subscribe(listener: () => void) {
			listeners.add(listener);
			return () => listeners.delete(listener);
		},
	};
})();

/**
 * The fake `useAuth`: reads the stand-in store as the real hook reads the
 * real one.
 *
 * @returns What `useAuth()` returns.
 */
function useFakeAuth(): ReturnType<typeof useAuth> {
	const { isLoading, isAuthenticated } = useSyncExternalStore(
		session.subscribe,
		session.get
	);
	return {
		user: isAuthenticated ? { id: 'u1', email: 'cat@example.com' } : null,
		isAuthenticated,
		isLoading,
		login: vi.fn(),
		register: vi.fn(),
		loginWithGoogle: vi.fn(),
		logout: vi.fn(),
		refreshUser: vi.fn(),
	};
}

/**
 * Stands in for the login page: shows the page it was asked to return to,
 * and how the visitor got there (`PUSH` or `REPLACE`).
 *
 * @returns E.g. "login, from /account, REPLACE".
 */
function LoginStandIn() {
	const { from } = readLoginPageState(useLocation().state);
	return (
		<p>
			login, from {String(from)}, {useNavigationType()}
		</p>
	);
}

/**
 * Stands in for the home page.
 *
 * @returns E.g. "home, REPLACE".
 */
function HomeStandIn() {
	return <p>home, {useNavigationType()}</p>;
}

/**
 * Renders a guarded page at `route`, next to stand-ins for the pages the
 * guard sends visitors to.
 *
 * @param route - The address the visitor opens. Default: the account page.
 */
function renderGuarded(route: string = PAGE_ROUTES.ACCOUNT) {
	renderWithProviders(
		<Routes>
			<Route
				path={PAGE_ROUTES.ACCOUNT}
				element={
					<RequireAuth>
						<p>the page</p>
					</RequireAuth>
				}
			/>
			<Route path={PAGE_ROUTES.LOGIN} element={<LoginStandIn />} />
			<Route path={PAGE_ROUTES.HOME} element={<HomeStandIn />} />
		</Routes>,
		{ route }
	);
}

beforeEach(() => {
	vi.mocked(useAuth).mockImplementation(useFakeAuth);
	session.set({ isLoading: false, isAuthenticated: false });
});

describe('RequireAuth', () => {
	it('shows the page to a signed-in visitor', () => {
		session.set({ isAuthenticated: true });
		renderGuarded();

		expect(screen.getByText('the page')).toBeInTheDocument();
		expect(screen.queryByRole('status')).not.toBeInTheDocument();
	});

	it('shows the loading cat, and nothing else, while the session check runs', () => {
		// a saved user counts as signed in meanwhile: the guard still waits
		session.set({ isLoading: true, isAuthenticated: true });
		renderGuarded();

		expect(screen.getByRole('status')).toHaveTextContent(en.COMMON.LOADING);
		expect(screen.queryByText('the page')).not.toBeInTheDocument();
		expect(screen.queryByText(/^login|^home/)).not.toBeInTheDocument();
	});

	it('shows the page once the check says the visitor is signed in', () => {
		session.set({ isLoading: true });
		renderGuarded();

		act(() => session.set({ isLoading: false, isAuthenticated: true }));

		expect(screen.getByText('the page')).toBeInTheDocument();
	});

	it('fades the cat out over the page when the check answers', () => {
		session.set({ isLoading: true });
		renderGuarded();

		act(() => session.set({ isLoading: false, isAuthenticated: true }));

		// still rendered, fading: removing it would skip the fade
		expect(screen.getByRole('status')).toHaveClass('opacity-0');
		expect(screen.getByText('the page')).toBeInTheDocument();
	});

	it('sends a visitor who arrives signed out to log in, with the whole address to come back to', () => {
		renderGuarded(`${PAGE_ROUTES.ACCOUNT}?tab=email#change`);

		expect(
			screen.getByText(
				`login, from ${PAGE_ROUTES.ACCOUNT}?tab=email#change, REPLACE`
			)
		).toBeInTheDocument();
	});

	it('sends a saved user whose session has ended to log in, not home', () => {
		// the saved user said signed in; the check says otherwise. The page
		// was never shown, so this is arriving signed out
		session.set({ isLoading: true, isAuthenticated: true });
		renderGuarded();

		act(() => session.set({ isLoading: false, isAuthenticated: false }));

		expect(
			screen.getByText(`login, from ${PAGE_ROUTES.ACCOUNT}, REPLACE`)
		).toBeInTheDocument();
	});

	it('sends a visitor who signs out on the page home, in its place (owner BG1)', () => {
		session.set({ isAuthenticated: true });
		renderGuarded();
		expect(screen.getByText('the page')).toBeInTheDocument();

		act(() => session.set({ isAuthenticated: false }));

		expect(screen.getByText('home, REPLACE')).toBeInTheDocument();
	});
});
