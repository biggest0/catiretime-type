import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import { PAGE_ROUTES } from '@/constants/routes';
import { useAuth } from '@/hooks/useAuth';
import en from '@/i18n/en/common.json';
import AccountPage from '@/pages/AccountPage';
import type { AuthUser } from '@/types/authTypes';

// the session comes from a fake useAuth; `logout` is a spy. Where the
// visitor goes after logging out is RequireAuth's job (its own test, and
// e2e/account.spec.ts for the two together)
vi.mock('@/hooks/useAuth');
const logout = vi.fn<() => Promise<void>>();

const EMAIL = 'cat@example.com';

/** A signed-in user the backend said nothing about (no verified flag). */
const USER: AuthUser = { id: 'u1', email: EMAIL };

/**
 * Fakes the session as the page reads it.
 *
 * @param user - Who is signed in on this browser, or null for nobody.
 */
function sessionIs(user: AuthUser | null) {
	vi.mocked(useAuth).mockReturnValue({
		user,
		isAuthenticated: user !== null,
		isLoading: false,
		login: vi.fn(),
		register: vi.fn(),
		loginWithGoogle: vi.fn(),
		logout,
		refreshUser: vi.fn(),
	});
}

/** Renders the page at its address. */
function renderPage() {
	renderWithProviders(<AccountPage />, { route: PAGE_ROUTES.ACCOUNT });
}

const logoutButton = () => screen.getByRole('button', { name: en.AUTH.LOGOUT });
const resendButton = () =>
	screen.queryByRole('button', { name: en.AUTH.VERIFY_RESEND });

beforeEach(() => {
	logout.mockReset().mockResolvedValue();
	sessionIs(USER);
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

	it("says the email isn't verified yet, and offers a new link (owner BE1)", () => {
		sessionIs({ ...USER, emailVerified: false });
		renderPage();

		// a second line about the same address
		const [address, status] = screen.getAllByRole('definition');
		expect(address).toHaveTextContent(EMAIL);
		expect(status).toHaveTextContent(en.AUTH.EMAIL_NOT_VERIFIED);
		expect(resendButton()).toBeInTheDocument();
	});

	it.each([
		['a verified email', { ...USER, emailVerified: true }],
		['an email the backend said nothing about', USER],
	])('says nothing more for %s (owner BK1)', (_label, user) => {
		sessionIs(user);
		renderPage();

		expect(screen.getAllByRole('definition')).toHaveLength(1);
		expect(resendButton()).not.toBeInTheDocument();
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
		await act(async () => answer());
	});

	it("says when the logout didn't go through, and lets the visitor try again (owner BM1)", async () => {
		// the store stays signed in and throws when the server can't be told
		logout.mockRejectedValueOnce(new TypeError('Failed to fetch'));
		const user = userEvent.setup();
		renderPage();

		await user.click(logoutButton());

		expect(await screen.findByRole('alert')).toHaveTextContent(
			en.AUTH.LOGOUT_FAILED
		);
		expect(logoutButton()).toHaveAttribute('aria-disabled', 'false');

		// the next try clears the message while it's out
		logout.mockReturnValueOnce(new Promise(() => {}));
		await user.click(logoutButton());
		expect(screen.queryByRole('alert')).not.toBeInTheDocument();
		expect(logout).toHaveBeenCalledTimes(2);
	});

	it('shows only its title without a user (the guard keeps them away)', () => {
		sessionIs(null);
		renderPage();

		expect(screen.queryByRole('definition')).not.toBeInTheDocument();
		expect(
			screen.queryByRole('button', { name: en.AUTH.LOGOUT })
		).not.toBeInTheDocument();
	});
});
