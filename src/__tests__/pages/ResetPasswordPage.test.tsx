import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import { ApiError, postForgotPassword } from '@/api/authApi';
import { PAGE_ROUTES } from '@/constants/routes';
import en from '@/i18n/en/common.json';
import ResetPasswordPage from '@/pages/ResetPasswordPage';
import { MAIN_CONTENT_ID } from '@/utils/a11y/pageFocus';

// the request is a spy; the rest of the module is real (`ApiError`, and
// what `authErrorMessage` reads)
vi.mock('@/api/authApi', async (importOriginal) => ({
	...(await importOriginal<typeof import('@/api/authApi')>()),
	postForgotPassword: vi.fn(),
}));

const EMAIL = 'cat@example.com';

/**
 * The sentence the check-your-inbox view shows.
 *
 * @param email - The address it names.
 * @returns E.g. "If cat@example.com has an account, …".
 */
const sentSentence = (email: string) =>
	en.AUTH.RESET_EMAIL_SENT.replace('{{email}}', email);

/**
 * The resend button's label while it waits, in words (plan 4.4 CD).
 *
 * @param seconds - The seconds left.
 * @returns E.g. "Resend in 30 Seconds", or "Resend in 1 Second".
 */
const waitLabel = (seconds: number) =>
	(seconds === 1 ? en.AUTH.RESEND_IN_one : en.AUTH.RESEND_IN_other).replace(
		'{{count}}',
		String(seconds)
	);

/**
 * Lets time pass on the fake clock, running the timers that fall due.
 *
 * @param seconds - How long.
 */
const passSeconds = (seconds: number) =>
	act(() => vi.advanceTimersByTimeAsync(seconds * 1000));

/**
 * Renders the page as a link opens it, in a `<main>` as the app does
 * (moving focus to the page's heading looks for it there).
 *
 * @param state - The navigation state it arrives with (the login page's).
 */
function renderPage(state?: unknown) {
	renderWithProviders(
		<main id={MAIN_CONTENT_ID}>
			<ResetPasswordPage />
		</main>,
		{
			route: { pathname: PAGE_ROUTES.RESET_PASSWORD, state },
		}
	);
}

const emailField = () => screen.getByLabelText(en.AUTH.EMAIL);
const sendButton = () =>
	screen.getByRole('button', { name: en.AUTH.SEND_RESET_LINK });

beforeEach(() => {
	vi.useFakeTimers({ shouldAdvanceTime: true });
	vi.mocked(postForgotPassword).mockReset().mockResolvedValue();
});

afterEach(() => {
	vi.useRealTimers();
});

describe('ResetPasswordPage', () => {
	it('asks for the email, with the browser told what it is', () => {
		renderPage();

		expect(
			screen.getByRole('heading', {
				level: 1,
				name: en.PAGES.RESET_PASSWORD.TITLE,
			})
		).toBeInTheDocument();
		expect(emailField()).toHaveAttribute('type', 'email');
		expect(emailField()).toHaveAttribute('autocomplete', 'email');
		expect(emailField()).toHaveValue('');
	});

	it('starts with the email typed on the login page (owner AZ1)', () => {
		renderPage({ email: EMAIL });

		expect(emailField()).toHaveValue(EMAIL);
	});

	it('names an empty email, with focus on it, and sends nothing', async () => {
		const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
		renderPage();

		await user.click(sendButton());

		expect(emailField()).toHaveAccessibleDescription(en.AUTH.EMAIL_REQUIRED);
		expect(emailField()).toHaveFocus();
		expect(postForgotPassword).not.toHaveBeenCalled();
	});

	it('sends the trimmed email, then says where the link went, with focus on it', async () => {
		const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
		renderPage();

		// a pasted no-break space: the browser strips ordinary ones itself
		await user.type(emailField(), `\u00A0${EMAIL}\u00A0`);
		await user.click(sendButton());

		expect(postForgotPassword).toHaveBeenCalledExactlyOnceWith(EMAIL);
		const heading = await screen.findByRole('heading', {
			level: 1,
			name: en.PAGES.RESET_PASSWORD.SENT_TITLE,
		});
		await waitFor(() => expect(heading).toHaveFocus());
		// never "sent": the server answers the same for an unknown address
		expect(screen.getByText(sentSentence(EMAIL))).toBeInTheDocument();
	});

	it('says it is sending, and ignores a second submit meanwhile', async () => {
		vi.mocked(postForgotPassword).mockReturnValue(new Promise(() => {}));
		const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
		renderPage({ email: EMAIL });

		await user.click(sendButton());
		const busy = screen.getByRole('button', {
			name: en.AUTH.SENDING_RESET_LINK,
		});
		expect(busy).toHaveAttribute('aria-disabled', 'true');
		await user.click(busy);

		expect(postForgotPassword).toHaveBeenCalledOnce();
	});

	it.each([
		[
			'too many requests',
			new ApiError(429, 'Too many requests', 'RATE_LIMITED'),
			en.AUTH.RATE_LIMITED,
		],
		['no connection', new TypeError('Failed to fetch'), en.AUTH.NETWORK_ERROR],
	])('says why it failed: %s', async (_label, error, message) => {
		vi.mocked(postForgotPassword).mockRejectedValue(error);
		const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
		renderPage({ email: EMAIL });

		await user.click(sendButton());

		expect(await screen.findByRole('alert')).toHaveTextContent(message);
		// the form stays, with what was typed
		expect(emailField()).toHaveValue(EMAIL);
	});

	it('offers to send the link again after 30 seconds (owner AY1)', async () => {
		const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
		renderPage({ email: EMAIL });
		await user.click(sendButton());

		const resend = await screen.findByRole('button', { name: waitLabel(30) });
		expect(resend).toHaveAttribute('aria-disabled', 'true');
		// the live region is there, empty, before it has anything to say
		const status = screen.getByRole('status');
		expect(status).toBeEmptyDOMElement();
		await user.click(resend);
		expect(postForgotPassword).toHaveBeenCalledOnce();

		// the last second, in the singular
		await passSeconds(29);
		expect(resend).toHaveTextContent(waitLabel(1));

		await passSeconds(1);
		expect(resend).toHaveTextContent(en.AUTH.RESEND_RESET_LINK);
		expect(resend).toHaveAttribute('aria-disabled', 'false');
		await user.click(resend);

		expect(postForgotPassword).toHaveBeenLastCalledWith(EMAIL);
		expect(postForgotPassword).toHaveBeenCalledTimes(2);
		// the same element: announced because its text changed. Waited for:
		// the text comes after the answer, and the fake clock moves with the
		// real one, so a busy machine can be later than the click
		expect(await screen.findByText(en.AUTH.RESET_LINK_RESENT)).toBe(status);
		// and waits again
		expect(resend).toHaveTextContent(waitLabel(30));
	});

	it('says why sending it again failed, and lets the visitor retry at once', async () => {
		const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
		renderPage({ email: EMAIL });
		await user.click(sendButton());
		await passSeconds(30);
		vi.mocked(postForgotPassword).mockRejectedValue(
			new TypeError('Failed to fetch')
		);

		await user.click(
			screen.getByRole('button', { name: en.AUTH.RESEND_RESET_LINK })
		);

		expect(await screen.findByRole('alert')).toHaveTextContent(
			en.AUTH.NETWORK_ERROR
		);
		// nothing went out, so no wait
		expect(
			screen.getByRole('button', { name: en.AUTH.RESEND_RESET_LINK })
		).toHaveAttribute('aria-disabled', 'false');
	});

	it('links back to the login page from both views', async () => {
		const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
		renderPage({ email: EMAIL });
		expect(
			screen.getByRole('link', { name: en.AUTH.BACK_TO_LOGIN })
		).toHaveAttribute('href', PAGE_ROUTES.LOGIN);

		await user.click(sendButton());

		expect(
			await screen.findByRole('link', { name: en.AUTH.BACK_TO_LOGIN })
		).toHaveAttribute('href', PAGE_ROUTES.LOGIN);
	});
});
