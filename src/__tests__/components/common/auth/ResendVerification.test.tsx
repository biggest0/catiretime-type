import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { fakeSession, FAKE_USER } from '@/__tests__/helpers/fakeSession';
import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import { ResendVerification } from '@/components/common/auth/ResendVerification';
import en from '@/i18n/en/common.json';

// the session comes from a fake useAuth: `refreshUser` is a spy
vi.mock('@/hooks/useAuth');
const session = fakeSession();

const RESEND = '/auth/user/resend-verification';

/**
 * The button's label while it waits, in words (plan 4.4 CD).
 *
 * @param seconds - The seconds left.
 * @returns E.g. "Resend in 30 Seconds", or "Resend in 1 Second".
 */
const waitLabel = (seconds: number) =>
	(seconds === 1
		? en.AUTH.VERIFY_RESEND_IN_one
		: en.AUTH.VERIFY_RESEND_IN_other
	).replace('{{count}}', String(seconds));

const resendButton = () => screen.getByRole('button');

/**
 * Replaces fetch: every request gets the given answer.
 *
 * @param status - The answer's status.
 * @param body - The answer's JSON body.
 * @returns The stub, to count the requests.
 */
function answerWith(status: number, body: unknown = { message: 'Sent.' }) {
	return vi.spyOn(globalThis, 'fetch').mockImplementation(
		async () =>
			new Response(JSON.stringify(body), {
				status,
				headers: { 'Content-Type': 'application/json' },
			})
	);
}

/**
 * Moves the fake clock on, firing the timers due meanwhile, and lets React
 * update the page.
 *
 * @param seconds - How many seconds pass.
 */
const passSeconds = (seconds: number) =>
	act(() => vi.advanceTimersByTimeAsync(seconds * 1000));

// shouldAdvanceTime: the fake clock also moves with real time, so Testing
// Library's own waiting (findBy…) still works
beforeEach(() => {
	vi.useFakeTimers({ shouldAdvanceTime: true });
	session.reset();
	session.signIn({ ...FAKE_USER, emailVerified: false });
});
afterEach(() => {
	vi.useRealTimers();
	vi.restoreAllMocks();
});

/** A user-event instance that moves the fake clock when it waits. */
const setupUser = () =>
	userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

describe('ResendVerification', () => {
	it('keeps its message area in the page from the start', () => {
		renderWithProviders(<ResendVerification />);

		// A live region must exist before its text changes, or screen
		// readers may not announce the change.
		expect(screen.getByRole('status')).toBeEmptyDOMElement();
	});

	it('waits 30 seconds after an email was just sent', async () => {
		const fetchStub = answerWith(200);
		const user = setupUser();
		renderWithProviders(<ResendVerification justSent />);

		expect(resendButton()).toHaveAccessibleName(waitLabel(30));
		// marked, not disabled: it stays reachable with the keyboard
		expect(resendButton()).toHaveAttribute('aria-disabled', 'true');
		expect(resendButton()).toBeEnabled();

		await user.click(resendButton());
		expect(fetchStub).not.toHaveBeenCalled();

		await passSeconds(1);
		expect(resendButton()).toHaveAccessibleName(waitLabel(29));

		// the last second, in the singular
		await passSeconds(28);
		expect(resendButton()).toHaveAccessibleName(waitLabel(1));

		await passSeconds(1);
		expect(resendButton()).toHaveAccessibleName(en.AUTH.VERIFY_RESEND);
		expect(resendButton()).toHaveAttribute('aria-disabled', 'false');
	});

	it("counts time spent away, when the page's timers were paused", async () => {
		renderWithProviders(<ResendVerification justSent />);

		// A phone pauses a background tab's timers while the visitor reads
		// their email: the clock moves on, the timers don't fire.
		vi.setSystemTime(Date.now() + 30_000);
		// back on the page, the next tick
		await passSeconds(1);

		expect(resendButton()).toHaveAccessibleName(en.AUTH.VERIFY_RESEND);
	});

	it('can send at once when no email was just sent', () => {
		renderWithProviders(<ResendVerification />);

		expect(resendButton()).toHaveAccessibleName(en.AUTH.VERIFY_RESEND);
		expect(resendButton()).toHaveAttribute('aria-disabled', 'false');
	});

	it('sends the email again, says so, and waits again', async () => {
		const fetchStub = answerWith(200);
		const user = setupUser();
		renderWithProviders(<ResendVerification />);

		await user.click(resendButton());

		expect(await screen.findByRole('status')).toHaveTextContent(
			en.AUTH.VERIFY_RESEND_SUCCESS
		);
		const request = fetchStub.mock.calls[0][0] as Request;
		expect(new URL(request.url).pathname).toBe(RESEND);
		expect(resendButton()).toHaveAccessibleName(waitLabel(30));
		// the visitor's place is kept: the button they pressed still has focus
		expect(resendButton()).toHaveFocus();
	});

	it('says it is sending and ignores another click meanwhile', async () => {
		// an answer that stays out until the test sends it
		let answer: (response: Response) => void = () => {};
		const fetchStub = vi
			.spyOn(globalThis, 'fetch')
			.mockImplementation(
				() => new Promise<Response>((resolve) => (answer = resolve))
			);
		const user = setupUser();
		renderWithProviders(<ResendVerification />);

		await user.click(resendButton());
		expect(resendButton()).toHaveAccessibleName(en.AUTH.VERIFY_RESENDING);
		expect(resendButton()).toHaveAttribute('aria-disabled', 'true');

		await user.click(resendButton());
		expect(fetchStub).toHaveBeenCalledOnce();

		answer(new Response(JSON.stringify({ message: 'Sent.' }), { status: 200 }));
		expect(await screen.findByRole('status')).toHaveTextContent(
			en.AUTH.VERIFY_RESEND_SUCCESS
		);
	});

	it.each([
		[
			'an address that is already verified',
			400,
			{ error: 'Email is already verified', code: 'EMAIL_ALREADY_VERIFIED' },
			en.AUTH.EMAIL_ALREADY_VERIFIED,
		],
		[
			'no session',
			401,
			{ error: 'Access token required', code: 'ACCESS_TOKEN_REQUIRED' },
			en.AUTH.LOGIN_REQUIRED,
		],
		[
			'too many requests',
			429,
			{ error: 'Too many requests', code: 'RATE_LIMITED' },
			en.AUTH.RATE_LIMITED,
		],
	])(
		'explains %s, and lets the visitor try again',
		async (_label, status, body, message) => {
			answerWith(status, body);
			const user = setupUser();
			renderWithProviders(<ResendVerification />);

			await user.click(resendButton());

			expect(await screen.findByRole('alert')).toHaveTextContent(message);
			expect(screen.getByRole('status')).toBeEmptyDOMElement();
			// nothing was sent, so there's nothing to wait for
			expect(resendButton()).toHaveAccessibleName(en.AUTH.VERIFY_RESEND);
			// only "already verified" says the page's account is out of date
			expect(session.refreshUser).toHaveBeenCalledTimes(
				body.code === 'EMAIL_ALREADY_VERIFIED' ? 1 : 0
			);
		}
	);

	it("asks for the account again on 'already verified', before saying so (CA)", async () => {
		// verified on another device: the page still has the old account
		answerWith(400, {
			error: 'Email is already verified',
			code: 'EMAIL_ALREADY_VERIFIED',
		});
		let refreshed: () => void = () => {};
		session.refreshUser.mockImplementation(
			() => new Promise((resolve) => (refreshed = resolve))
		);
		const user = setupUser();
		renderWithProviders(<ResendVerification />);

		await user.click(resendButton());

		// the account page shows this only while the account says "not
		// verified": with the new one it takes the button away instead
		await vi.waitFor(() => expect(session.refreshUser).toHaveBeenCalledOnce());
		expect(screen.queryByRole('alert')).not.toBeInTheDocument();
		await act(async () => refreshed());
		expect(await screen.findByRole('alert')).toHaveTextContent(
			en.AUTH.EMAIL_ALREADY_VERIFIED
		);
	});

	it("says the server couldn't be reached when fetch fails", async () => {
		vi.spyOn(globalThis, 'fetch').mockRejectedValue(
			new TypeError('Failed to fetch')
		);
		const user = setupUser();
		renderWithProviders(<ResendVerification />);

		await user.click(resendButton());

		expect(await screen.findByRole('alert')).toHaveTextContent(
			en.AUTH.NETWORK_ERROR
		);
	});
});
