import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { fakeSession, FAKE_USER } from '@/__tests__/helpers/fakeSession';
import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import { PAGE_ROUTES } from '@/constants/routes';
import en from '@/i18n/en/common.json';
import AccountPage from '@/pages/AccountPage';

// the session comes from a fake useAuth; `logout` is a spy. Where the
// visitor goes after logging out is RequireAuth's job (its own test, and
// e2e/account.spec.ts for the two together)
vi.mock('@/hooks/useAuth');
const session = fakeSession();

/** Renders the page at its address. */
function renderPage() {
	renderWithProviders(<AccountPage />, { route: PAGE_ROUTES.ACCOUNT });
}

const logoutButton = () => screen.getByRole('button', { name: en.AUTH.LOGOUT });
const resendButton = () =>
	screen.queryByRole('button', { name: en.AUTH.VERIFY_RESEND });

beforeEach(() => {
	session.reset();
	// a user the backend said nothing about (no verified flag)
	session.signIn();
});
// put back fetch, which a test replaces
afterEach(() => vi.restoreAllMocks());

describe('AccountPage', () => {
	it("shows the signed-in visitor's email, under its label", () => {
		renderPage();

		expect(
			screen.getByRole('heading', { level: 1, name: en.PAGES.ACCOUNT.TITLE })
		).toBeInTheDocument();
		expect(screen.getByRole('term')).toHaveTextContent(en.AUTH.EMAIL);
		expect(screen.getByRole('definition')).toHaveTextContent(FAKE_USER.email);
	});

	it("says the email isn't verified yet, and offers a new link (owner BE1)", () => {
		session.signIn({ ...FAKE_USER, emailVerified: false });
		renderPage();

		// a second line about the same address
		const [address, status] = screen.getAllByRole('definition');
		expect(address).toHaveTextContent(FAKE_USER.email);
		expect(status).toHaveTextContent(en.AUTH.EMAIL_NOT_VERIFIED);
		expect(resendButton()).toBeInTheDocument();
	});

	it("stops saying 'not verified' when a resend finds the email already verified (CA)", async () => {
		// verified on another device since this page loaded
		session.signIn({ ...FAKE_USER, emailVerified: false });
		session.refreshUser.mockImplementation(async () =>
			session.signIn({ ...FAKE_USER, emailVerified: true })
		);
		vi.spyOn(globalThis, 'fetch').mockResolvedValue(
			new Response(
				JSON.stringify({
					error: 'Email is already verified',
					code: 'EMAIL_ALREADY_VERIFIED',
				}),
				{ status: 400, headers: { 'Content-Type': 'application/json' } }
			)
		);
		const user = userEvent.setup();
		renderPage();

		await user.click(resendButton()!);

		// the page now shows the account as it is: verified, nothing to send
		await vi.waitFor(() => expect(resendButton()).not.toBeInTheDocument());
		expect(screen.getAllByRole('definition')).toHaveLength(1);
		expect(
			screen.queryByText(en.AUTH.EMAIL_NOT_VERIFIED)
		).not.toBeInTheDocument();
		expect(screen.queryByRole('alert')).not.toBeInTheDocument();
	});

	it.each([
		['a verified email', { ...FAKE_USER, emailVerified: true }],
		['an email the backend said nothing about', FAKE_USER],
	])('says nothing more for %s (owner BK1)', (_label, user) => {
		session.signIn(user);
		renderPage();

		expect(screen.getAllByRole('definition')).toHaveLength(1);
		expect(resendButton()).not.toBeInTheDocument();
	});

	it('logs out, says so meanwhile and ignores a second click', async () => {
		// the server takes its time
		let answer = () => {};
		session.logout.mockReturnValue(
			new Promise((resolve) => (answer = resolve))
		);
		const user = userEvent.setup();
		renderPage();

		await user.click(logoutButton());
		const busy = screen.getByRole('button', { name: en.AUTH.LOGGING_OUT });
		expect(busy).toHaveAttribute('aria-disabled', 'true');
		await user.click(busy);

		expect(session.logout).toHaveBeenCalledOnce();
		await act(async () => answer());
	});

	it("says when the logout didn't go through, and lets the visitor try again (owner BM1)", async () => {
		// the store stays signed in and throws when the server can't be told
		session.logout.mockRejectedValueOnce(new TypeError('Failed to fetch'));
		const user = userEvent.setup();
		renderPage();

		await user.click(logoutButton());

		expect(await screen.findByRole('alert')).toHaveTextContent(
			en.AUTH.LOGOUT_FAILED
		);
		expect(logoutButton()).toHaveAttribute('aria-disabled', 'false');

		// the next try clears the message while it's out
		session.logout.mockReturnValueOnce(new Promise(() => {}));
		await user.click(logoutButton());
		expect(screen.queryByRole('alert')).not.toBeInTheDocument();
		expect(session.logout).toHaveBeenCalledTimes(2);
	});

	it('offers the choice of visual style (owner, plan 3.4)', () => {
		renderPage();

		expect(
			screen.getByRole('group', { name: en.THEME.STYLE })
		).toBeInTheDocument();
	});

	it('shows only its title without a user (the guard keeps them away)', () => {
		session.set({ user: null });
		renderPage();

		expect(screen.queryByRole('definition')).not.toBeInTheDocument();
		expect(
			screen.queryByRole('button', { name: en.AUTH.LOGOUT })
		).not.toBeInTheDocument();
	});
});
