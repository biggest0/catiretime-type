import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import { ApiError, postResetPassword } from '@/api/authApi';
import { PAGE_ROUTES, ROUTE_PATTERNS } from '@/constants/routes';
import { useAuth } from '@/hooks/useAuth';
import en from '@/i18n/en/common.json';
import NewPasswordPage from '@/pages/NewPasswordPage';
import { MAIN_CONTENT_ID } from '@/utils/a11y/pageFocus';

// the request is a spy; the rest of the module is real (`ApiError`, and
// what `authErrorMessage` reads)
vi.mock('@/api/authApi', async (importOriginal) => ({
	...(await importOriginal<typeof import('@/api/authApi')>()),
	postResetPassword: vi.fn(),
}));
// the session comes from a fake useAuth; `logout` is a spy
vi.mock('@/hooks/useAuth');
const logout = vi.fn<() => Promise<void>>();

/** The token in the emailed link. */
const TOKEN = 'f00d42';

/** A password that meets every rule. */
const GOOD = 'Abcdefg1';

/**
 * Fakes the session as the page reads it.
 *
 * @param isAuthenticated - Whether someone is signed in on this browser.
 */
function sessionIs(isAuthenticated: boolean) {
	vi.mocked(useAuth).mockReturnValue({
		user: isAuthenticated ? { id: 'u1', email: 'cat@example.com' } : null,
		isAuthenticated,
		isLoading: false,
		login: vi.fn(),
		register: vi.fn(),
		loginWithGoogle: vi.fn(),
		logout,
		refreshUser: vi.fn(),
	});
}

/**
 * Renders the page as the emailed link opens it, in a `<main>` as the app
 * does (moving focus to the page's heading looks for it there).
 */
function renderPage() {
	renderWithProviders(
		<main id={MAIN_CONTENT_ID}>
			<Routes>
				<Route
					path={ROUTE_PATTERNS.NEW_PASSWORD}
					element={<NewPasswordPage />}
				/>
			</Routes>
		</main>,
		{ route: `${PAGE_ROUTES.RESET_PASSWORD}/${TOKEN}` }
	);
}

const passwordField = () => screen.getByLabelText(en.AUTH.NEW_PASSWORD);
const confirmationField = () =>
	screen.getByLabelText(en.AUTH.CONFIRM_NEW_PASSWORD);
const submitButton = () =>
	screen.getByRole('button', { name: en.AUTH.RESET_PASSWORD });

/**
 * Types the two passwords and sends the form.
 *
 * @param password - The new password.
 * @param confirmation - The same again, or not.
 */
async function submit(password: string, confirmation = password) {
	const user = userEvent.setup();
	if (password) await user.type(passwordField(), password);
	if (confirmation) await user.type(confirmationField(), confirmation);
	await user.click(submitButton());
}

beforeEach(() => {
	vi.mocked(postResetPassword).mockReset().mockResolvedValue();
	logout.mockReset().mockResolvedValue();
	sessionIs(false);
});

describe('NewPasswordPage', () => {
	it('asks for the new password twice, with its rules and the browser told', () => {
		renderPage();

		expect(
			screen.getByRole('heading', {
				level: 1,
				name: en.PAGES.NEW_PASSWORD.TITLE,
			})
		).toBeInTheDocument();
		// new-password: browsers offer to make one up and save it
		expect(passwordField()).toHaveAttribute('autocomplete', 'new-password');
		expect(confirmationField()).toHaveAttribute('autocomplete', 'new-password');
		expect(screen.getByText(en.AUTH.PASSWORD_RULES)).toBeInTheDocument();
	});

	it('names both empty fields, with focus on the first, and sends nothing', async () => {
		renderPage();

		await submit('', '');

		expect(passwordField()).toHaveAccessibleDescription(
			expect.stringContaining(en.AUTH.NEW_PASSWORD_REQUIRED)
		);
		expect(confirmationField()).toHaveAccessibleDescription(
			en.AUTH.CONFIRM_PASSWORD_REQUIRED
		);
		expect(passwordField()).toHaveFocus();
		expect(postResetPassword).not.toHaveBeenCalled();
	});

	it('refuses a password that breaks a rule, before sending it', async () => {
		renderPage();

		await submit('abcdefg1');

		expect(passwordField()).toHaveAccessibleDescription(
			expect.stringContaining(en.AUTH.PASSWORD_RULES_UNMET)
		);
		expect(postResetPassword).not.toHaveBeenCalled();
	});

	it('puts focus on the confirmation when only it is wrong', async () => {
		renderPage();

		await submit(GOOD, 'Abcdefg2');

		expect(confirmationField()).toHaveAccessibleDescription(
			en.AUTH.PASSWORDS_MISMATCH
		);
		expect(confirmationField()).toHaveFocus();
		expect(postResetPassword).not.toHaveBeenCalled();
	});

	it("sends the link's token and the password as typed, then says it's changed (owner BA1)", async () => {
		renderPage();

		await submit(` ${GOOD} `);

		expect(postResetPassword).toHaveBeenCalledExactlyOnceWith(
			TOKEN,
			` ${GOOD} `
		);
		const heading = await screen.findByRole('heading', {
			level: 1,
			name: en.PAGES.NEW_PASSWORD.SUCCESS_TITLE,
		});
		await waitFor(() => expect(heading).toHaveFocus());
		expect(screen.getByText(en.AUTH.RESET_SUCCESS)).toBeInTheDocument();
		expect(screen.getByText(en.AUTH.RESET_SIGNED_OUT)).toBeInTheDocument();
		expect(
			screen.getByRole('link', { name: en.AUTH.RESET_GO_TO_LOGIN })
		).toHaveAttribute('href', PAGE_ROUTES.LOGIN);
	});

	it('signs out a visitor signed in on this browser, once the password is changed (owner BB1)', async () => {
		sessionIs(true);
		renderPage();

		await submit(GOOD);

		await screen.findByText(en.AUTH.RESET_SUCCESS);
		expect(logout).toHaveBeenCalledOnce();
	});

	it('still says the password changed when the logout after it fails (owner BM1)', async () => {
		// the store stays signed in and throws when the server can't be told
		logout.mockRejectedValue(new TypeError('Failed to fetch'));
		sessionIs(true);
		renderPage();

		await submit(GOOD);

		// the change worked: the server has ended every session already
		expect(await screen.findByText(en.AUTH.RESET_SUCCESS)).toBeInTheDocument();
		expect(screen.queryByRole('alert')).not.toBeInTheDocument();
	});

	it('signs nobody out when nobody is signed in', async () => {
		renderPage();

		await submit(GOOD);

		await screen.findByText(en.AUTH.RESET_SUCCESS);
		expect(logout).not.toHaveBeenCalled();
	});

	it('says it is resetting, and ignores a second submit meanwhile', async () => {
		vi.mocked(postResetPassword).mockReturnValue(new Promise(() => {}));
		const user = userEvent.setup();
		renderPage();

		await submit(GOOD);
		const busy = screen.getByRole('button', {
			name: en.AUTH.RESETTING_PASSWORD,
		});
		expect(busy).toHaveAttribute('aria-disabled', 'true');
		await user.click(busy);

		expect(postResetPassword).toHaveBeenCalledOnce();
	});

	it('says a refused link has expired, offers a new one, and signs nobody out', async () => {
		vi.mocked(postResetPassword).mockRejectedValue(
			new ApiError(401, 'Invalid or expired reset token', 'RESET_TOKEN_INVALID')
		);
		sessionIs(true);
		renderPage();

		await submit(GOOD);

		expect(await screen.findByRole('alert')).toHaveTextContent(
			en.AUTH.RESET_TOKEN_INVALID
		);
		expect(
			screen.getByRole('link', { name: en.AUTH.REQUEST_NEW_LINK })
		).toHaveAttribute('href', PAGE_ROUTES.RESET_PASSWORD);
		expect(logout).not.toHaveBeenCalled();
	});

	it('says why any other refusal failed, without offering a new link', async () => {
		vi.mocked(postResetPassword).mockRejectedValue(
			new ApiError(429, 'Too many requests', 'RATE_LIMITED')
		);
		renderPage();

		await submit(GOOD);

		expect(await screen.findByRole('alert')).toHaveTextContent(
			en.AUTH.RATE_LIMITED
		);
		expect(
			screen.queryByRole('link', { name: en.AUTH.REQUEST_NEW_LINK })
		).not.toBeInTheDocument();
	});

	it('links back to the login page', () => {
		renderPage();

		expect(
			screen.getByRole('link', { name: en.AUTH.BACK_TO_LOGIN })
		).toHaveAttribute('href', PAGE_ROUTES.LOGIN);
	});
});
