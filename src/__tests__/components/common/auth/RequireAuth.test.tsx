import { act, screen } from '@testing-library/react';
import {
	Route,
	Routes,
	useLocation,
	useNavigationType,
} from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { fakeSession, FAKE_USER } from '@/__tests__/helpers/fakeSession';
import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import { RequireAuth } from '@/components/common/auth/RequireAuth';
import { PAGE_ROUTES } from '@/constants/routes';
import i18n from '@/i18n/config';
import en from '@/i18n/en/common.json';
import { localePath } from '@/i18n/languageAddress';
import { readLoginPageState } from '@/utils/auth/loginReturn';

// the session comes from a fake useAuth: a stand-in store that, like the
// real one, re-renders what reads it, so a sign-out while the page is shown
// reaches the guard as it would in the app
vi.mock('@/hooks/useAuth');
const session = fakeSession();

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
			<Route
				path={localePath(PAGE_ROUTES.HOME, 'fr')}
				element={<p>The French home page</p>}
			/>
		</Routes>,
		{ route }
	);
}

afterEach(async () => {
	await i18n.changeLanguage('en');
	// after the language reset, which saves 'en' again
	localStorage.clear();
});

beforeEach(() => {
	session.reset();
});

describe('RequireAuth', () => {
	it('shows the page to a signed-in visitor', () => {
		session.signIn();
		renderGuarded();

		expect(screen.getByText('the page')).toBeInTheDocument();
		expect(screen.queryByRole('status')).not.toBeInTheDocument();
	});

	it('shows the loading cat, and nothing else, while the session check runs', () => {
		// a saved user counts as signed in meanwhile: the guard still waits
		session.set({ isLoading: true, user: FAKE_USER });
		renderGuarded();

		expect(screen.getByRole('status')).toHaveTextContent(en.COMMON.LOADING);
		expect(screen.queryByText('the page')).not.toBeInTheDocument();
		expect(screen.queryByText(/^login|^home/)).not.toBeInTheDocument();
	});

	it('shows the page once the check says the visitor is signed in', () => {
		session.set({ isLoading: true });
		renderGuarded();

		act(() => session.set({ isLoading: false, user: FAKE_USER }));

		expect(screen.getByText('the page')).toBeInTheDocument();
	});

	it('fades the cat out over the page when the check answers', () => {
		session.set({ isLoading: true });
		renderGuarded();

		act(() => session.set({ isLoading: false, user: FAKE_USER }));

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
		session.set({ isLoading: true, user: FAKE_USER });
		renderGuarded();

		act(() => session.set({ isLoading: false, user: null }));

		expect(
			screen.getByText(`login, from ${PAGE_ROUTES.ACCOUNT}, REPLACE`)
		).toBeInTheDocument();
	});

	it('sends a visitor who signs out on the page home, in its place (owner BG1)', () => {
		session.signIn();
		renderGuarded();
		expect(screen.getByText('the page')).toBeInTheDocument();

		act(() => session.set({ user: null }));

		expect(screen.getByText('home, REPLACE')).toBeInTheDocument();
	});

	it("sends them to the home page in the visitor's language (plan 4.6, CK)", async () => {
		await i18n.changeLanguage('fr');
		session.signIn();
		renderGuarded();

		act(() => session.set({ user: null }));

		expect(screen.getByText('The French home page')).toBeInTheDocument();
	});
});
