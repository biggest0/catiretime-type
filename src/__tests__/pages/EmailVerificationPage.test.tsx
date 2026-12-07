import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { fakeSession } from '@/__tests__/helpers/fakeSession';
import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import { ApiError, postVerifyEmail } from '@/api/authApi';
import { VERIFIED_EMAIL_TOKEN } from '@/constants/keys';
import { PAGE_ROUTES } from '@/constants/routes';
import i18n from '@/i18n/config';
import en from '@/i18n/en/common.json';
import fr from '@/i18n/fr/common.json';
import { localePath } from '@/i18n/languageAddress';
import EmailVerificationPage from '@/pages/EmailVerificationPage';

// the verification request is a spy; the rest of the module is real
// (`ApiError`, and what `authErrorMessage` reads)
vi.mock('@/api/authApi', async (importOriginal) => ({
	...(await importOriginal<typeof import('@/api/authApi')>()),
	postVerifyEmail: vi.fn(),
}));
// the session comes from a fake useAuth; `refreshUser` is a spy
vi.mock('@/hooks/useAuth');
const session = fakeSession();

/** The token in the emailed link. */
const TOKEN = 'c0ffee42';

/** The address the emailed link opens. */
const LINK = `${PAGE_ROUTES.VERIFY_EMAIL}?token=${TOKEN}`;

/** A link the backend refuses: unknown, used or expired. */
const refusedLink = new ApiError(
	401,
	'Invalid or expired verification token',
	'VERIFICATION_TOKEN_INVALID'
);

/** Stands in for the login page: shows the state it was given. */
function LoginStand() {
	return <p data-testid="login">{JSON.stringify(useLocation().state)}</p>;
}

/**
 * Renders the page as the emailed link opens it, in StrictMode around
 * everything: React then runs its effect twice, as in development.
 *
 * @param route - The address.
 * @returns Testing Library's render result: `unmount()` ends the visit, and
 *   rendering again is a reload of the same tab.
 */
function renderPage(route = LINK) {
	return renderWithProviders(
		<Routes>
			<Route
				path={PAGE_ROUTES.VERIFY_EMAIL}
				element={<EmailVerificationPage />}
			/>
			<Route path={PAGE_ROUTES.LOGIN} element={<LoginStand />} />
		</Routes>,
		{ route, reactStrictMode: true }
	);
}

/** @returns The page's `h1`, whatever its text. */
const pageHeading = () => screen.getByRole('heading', { level: 1 });

beforeEach(() => {
	sessionStorage.clear();
	vi.mocked(postVerifyEmail).mockReset().mockResolvedValue();
	session.reset();
});

afterEach(async () => {
	// the storage spies
	vi.restoreAllMocks();
	await i18n.changeLanguage('en');
	// after the language reset, which saves 'en' again
	localStorage.clear();
});

describe('EmailVerificationPage', () => {
	it('says it is checking the link', () => {
		// a request that never answers, so the page stays on it
		vi.mocked(postVerifyEmail).mockReturnValue(new Promise(() => {}));

		renderPage();

		expect(pageHeading()).toHaveTextContent(en.PAGES.VERIFY_EMAIL.TITLE);
		expect(screen.getByRole('status')).toHaveTextContent(
			en.AUTH.VERIFY_VERIFYING
		);
	});

	it('sends the token once, then says the email is verified (owner)', async () => {
		renderPage();

		expect(
			await screen.findByRole('heading', {
				level: 1,
				name: en.PAGES.VERIFY_EMAIL.SUCCESS_TITLE,
			})
		).toBeInTheDocument();
		// StrictMode ran the effect twice: a second request would spend a
		// used token, be refused, and could arrive last
		expect(postVerifyEmail).toHaveBeenCalledExactlyOnceWith(TOKEN);
	});

	it('then asks the server for the user again, once (owner BL1)', async () => {
		renderPage();

		await screen.findByText(en.AUTH.VERIFY_SUCCESS);

		// the account page would otherwise still say "Not verified yet". Once,
		// though StrictMode ran the effect twice
		expect(session.refreshUser).toHaveBeenCalledOnce();
	});

	it('announces the result in the status line that said it was checking', async () => {
		renderPage();
		const status = screen.getByRole('status');

		await screen.findByText(en.AUTH.VERIFY_SUCCESS);

		// the same element: a live region is announced when its text changes
		expect(screen.getByRole('status')).toBe(status);
		expect(status).toHaveTextContent(en.AUTH.VERIFY_SUCCESS);
	});

	it('offers the home page and the account page next (owner)', async () => {
		renderPage();

		expect(
			await screen.findByRole('link', { name: en.AUTH.VERIFY_GO_HOME })
		).toHaveAttribute('href', PAGE_ROUTES.HOME);
		expect(
			screen.getByRole('link', { name: en.AUTH.VERIFY_GO_TO_ACCOUNT })
		).toHaveAttribute('href', PAGE_ROUTES.ACCOUNT);
	});

	it("offers the home page in the visitor's language (plan 4.6, CK)", async () => {
		await i18n.changeLanguage('fr');

		renderPage();

		expect(
			await screen.findByRole('link', { name: fr.AUTH.VERIFY_GO_HOME })
		).toHaveAttribute('href', localePath(PAGE_ROUTES.HOME, 'fr'));
	});

	it('says verified again on a reload, without sending the spent token', async () => {
		const firstVisit = renderPage();
		await screen.findByText(en.AUTH.VERIFY_SUCCESS);
		firstVisit.unmount();

		renderPage();

		expect(pageHeading()).toHaveTextContent(
			en.PAGES.VERIFY_EMAIL.SUCCESS_TITLE
		);
		expect(postVerifyEmail).toHaveBeenCalledTimes(1);
		// nothing new to ask: this page load's session check is fresh
		expect(session.refreshUser).toHaveBeenCalledTimes(1);
	});

	it("sends a different link's token, whatever this tab verified before", () => {
		sessionStorage.setItem(VERIFIED_EMAIL_TOKEN, 'an-older-token');
		vi.mocked(postVerifyEmail).mockReturnValue(new Promise(() => {}));

		renderPage();

		expect(postVerifyEmail).toHaveBeenCalledExactlyOnceWith(TOKEN);
	});

	it("still says verified when the tab can't remember it (storage blocked)", async () => {
		vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
			throw new DOMException('Blocked', 'SecurityError');
		});
		vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
			throw new DOMException('Blocked', 'SecurityError');
		});

		renderPage();

		expect(await screen.findByText(en.AUTH.VERIFY_SUCCESS)).toBeInTheDocument();
	});

	it("says a refused link failed, in the visitor's language", async () => {
		vi.mocked(postVerifyEmail).mockRejectedValue(refusedLink);

		renderPage();

		expect(await screen.findByRole('alert')).toHaveTextContent(
			en.AUTH.VERIFY_FAILED
		);
		expect(pageHeading()).toHaveTextContent(en.PAGES.VERIFY_EMAIL.TITLE);
		expect(screen.getByRole('status')).toBeEmptyDOMElement();
		expect(session.refreshUser).not.toHaveBeenCalled();
	});

	it('sends a visitor who is not signed in to log in, and back here (owner AW1)', async () => {
		vi.mocked(postVerifyEmail).mockRejectedValue(refusedLink);
		const user = userEvent.setup();

		renderPage();

		expect(
			await screen.findByText(en.AUTH.VERIFY_LOGIN_FOR_LINK)
		).toBeInTheDocument();
		// the backend sends a new link only to a session: no resend button
		expect(
			screen.queryByRole('button', { name: en.AUTH.VERIFY_RESEND })
		).not.toBeInTheDocument();

		await user.click(screen.getByRole('link', { name: en.AUTH.LOGIN }));

		// back here without the token, which didn't work
		expect(JSON.parse(screen.getByTestId('login').textContent ?? '')).toEqual({
			from: PAGE_ROUTES.VERIFY_EMAIL,
		});
	});

	it('gives a signed-in visitor the resend button instead', async () => {
		vi.mocked(postVerifyEmail).mockRejectedValue(refusedLink);
		session.signIn();

		renderPage();

		expect(
			await screen.findByRole('button', { name: en.AUTH.VERIFY_RESEND })
		).toBeInTheDocument();
		expect(
			screen.queryByRole('link', { name: en.AUTH.LOGIN })
		).not.toBeInTheDocument();
	});

	it('offers neither until the session check has answered', async () => {
		vi.mocked(postVerifyEmail).mockRejectedValue(refusedLink);
		session.set({ isLoading: true });

		renderPage();

		await screen.findByRole('alert');
		expect(screen.queryByRole('button')).not.toBeInTheDocument();
		expect(
			screen.queryByRole('link', { name: en.AUTH.LOGIN })
		).not.toBeInTheDocument();
	});

	it('says a link with no token failed, without asking the server', () => {
		renderPage(PAGE_ROUTES.VERIFY_EMAIL);

		expect(screen.getByRole('alert')).toHaveTextContent(en.AUTH.VERIFY_FAILED);
		expect(postVerifyEmail).not.toHaveBeenCalled();
	});

	it('tries again on a reload when the server was out of reach', async () => {
		vi.mocked(postVerifyEmail).mockRejectedValueOnce(
			new TypeError('Failed to fetch')
		);
		const firstVisit = renderPage();
		expect(await screen.findByRole('alert')).toHaveTextContent(
			en.AUTH.NETWORK_ERROR
		);
		firstVisit.unmount();

		renderPage();

		expect(await screen.findByText(en.AUTH.VERIFY_SUCCESS)).toBeInTheDocument();
		expect(postVerifyEmail).toHaveBeenCalledTimes(2);
	});
});
