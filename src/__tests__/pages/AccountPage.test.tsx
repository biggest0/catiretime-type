import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes, useNavigationType } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import { PAGE_ROUTES } from '@/constants/routes';
import { useAuth } from '@/hooks/useAuth';
import en from '@/i18n/en/common.json';
import AccountPage from '@/pages/AccountPage';

// the session comes from a fake useAuth; `logout` is a spy
vi.mock('@/hooks/useAuth');
const logout = vi.fn<() => Promise<void>>();

const EMAIL = 'cat@example.com';

/**
 * Fakes the session as the page reads it.
 *
 * @param isAuthenticated - Whether someone is signed in on this browser.
 */
function sessionIs(isAuthenticated: boolean) {
	vi.mocked(useAuth).mockReturnValue({
		user: isAuthenticated ? { id: 'u1', email: EMAIL } : null,
		isAuthenticated,
		isLoading: false,
		login: vi.fn(),
		register: vi.fn(),
		loginWithGoogle: vi.fn(),
		logout,
	});
}

/**
 * Stands in for the home page, and shows how the visitor got there
 * (`PUSH` or `REPLACE`).
 *
 * @returns E.g. "home, REPLACE".
 */
function HomeStandIn() {
	return <p>home, {useNavigationType()}</p>;
}

/** Renders the page at its address, next to a stand-in home page. */
function renderPage() {
	renderWithProviders(
		<Routes>
			<Route path={PAGE_ROUTES.ACCOUNT} element={<AccountPage />} />
			<Route path={PAGE_ROUTES.HOME} element={<HomeStandIn />} />
		</Routes>,
		{ route: PAGE_ROUTES.ACCOUNT }
	);
}

const logoutButton = () => screen.getByRole('button', { name: en.AUTH.LOGOUT });

beforeEach(() => {
	logout.mockReset().mockResolvedValue();
	sessionIs(true);
});

describe('AccountPage', () => {
	it("shows the signed-in visitor's email, under its label", () => {
		renderPage();

		expect(
			screen.getByRole('heading', { level: 1, name: en.PAGES.ACCOUNT.TITLE })
		).toBeInTheDocument();
		expect(screen.getByRole('term')).toHaveTextContent(en.AUTH.EMAIL);
		expect(screen.getByRole('definition')).toHaveTextContent(EMAIL);
	});

	it('logs out, says so meanwhile and ignores a second click', async () => {
		// the server takes its time
		let answer = () => {};
		logout.mockReturnValue(new Promise((resolve) => (answer = resolve)));
		const user = userEvent.setup();
		renderPage();

		await user.click(logoutButton());
		const busy = screen.getByRole('button', { name: en.AUTH.LOGGING_OUT });
		expect(busy).toHaveAttribute('aria-disabled', 'true');
		await user.click(busy);

		expect(logout).toHaveBeenCalledOnce();
		// still here until the sign-out is done
		expect(screen.queryByText(/^home/)).not.toBeInTheDocument();
		await act(async () => answer());
	});

	it('then goes to the home page, in place of this one (owner BF1)', async () => {
		const user = userEvent.setup();
		renderPage();

		await user.click(logoutButton());

		expect(await screen.findByText('home, REPLACE')).toBeInTheDocument();
	});

	it('shows no email and no button to a signed-out visitor', () => {
		sessionIs(false);
		renderPage();

		expect(screen.queryByRole('definition')).not.toBeInTheDocument();
		expect(
			screen.queryByRole('button', { name: en.AUTH.LOGOUT })
		).not.toBeInTheDocument();
	});
});
