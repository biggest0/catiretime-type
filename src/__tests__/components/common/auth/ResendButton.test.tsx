import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import { ApiError } from '@/api/authApi';
import { ResendButton } from '@/components/common/auth/ResendButton';
import en from '@/i18n/en/common.json';

// What each of its two users does with it (the request, their own labels)
// is in their tests: ResendVerification.test.tsx and
// ResetPasswordPage.test.tsx. This one checks what the button promises any
// user, with labels made up for it.

/** Made-up labels: the button shows whatever its user passes. */
const LABELS = {
	send: 'Send it again',
	sending: 'Sending it',
	wait: (seconds: number) => `Wait ${seconds}s`,
	sent: 'It went out.',
};

/** The request, a spy that resolves unless a test says otherwise. */
const send = vi.fn<() => Promise<unknown>>();

const button = () => screen.getByRole('button');

/**
 * Moves the fake clock on, firing the timers due meanwhile, and lets React
 * update the page.
 *
 * @param seconds - How many seconds pass.
 */
const passSeconds = (seconds: number) =>
	act(() => vi.advanceTimersByTimeAsync(seconds * 1000));

/** A user-event instance that moves the fake clock when it waits. */
const setupUser = () =>
	userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

// shouldAdvanceTime: the fake clock also moves with real time, so Testing
// Library's own waiting (findBy…) still works
beforeEach(() => {
	vi.useFakeTimers({ shouldAdvanceTime: true });
	send.mockReset().mockResolvedValue(undefined);
});
afterEach(() => vi.useRealTimers());

describe('ResendButton', () => {
	it('keeps its status line in the page from the start, empty', () => {
		renderWithProviders(
			<ResendButton send={send} labels={LABELS} errorFlow="other" />
		);

		// a live region must exist before its text changes
		expect(screen.getByRole('status')).toBeEmptyDOMElement();
		expect(button()).toHaveAccessibleName(LABELS.send);
	});

	it('sends on a click, says so, and waits 30 seconds before the next', async () => {
		const user = setupUser();
		renderWithProviders(
			<ResendButton send={send} labels={LABELS} errorFlow="other" />
		);

		await user.click(button());

		expect(await screen.findByRole('status')).toHaveTextContent(LABELS.sent);
		expect(send).toHaveBeenCalledOnce();
		expect(button()).toHaveAccessibleName(LABELS.wait(30));
		// the visitor's place is kept: the button they pressed still has focus
		expect(button()).toHaveFocus();

		await passSeconds(30);
		expect(button()).toHaveAccessibleName(LABELS.send);
	});

	it('starts with the wait when an email was just sent, and sends nothing meanwhile', async () => {
		const user = setupUser();
		renderWithProviders(
			<ResendButton send={send} labels={LABELS} errorFlow="other" justSent />
		);

		expect(button()).toHaveAccessibleName(LABELS.wait(30));
		// marked, not disabled: it stays reachable with the keyboard
		expect(button()).toHaveAttribute('aria-disabled', 'true');
		expect(button()).toBeEnabled();
		await user.click(button());

		expect(send).not.toHaveBeenCalled();
	});

	it('says it is sending, and ignores another click meanwhile', async () => {
		send.mockReturnValue(new Promise(() => {}));
		const user = setupUser();
		renderWithProviders(
			<ResendButton send={send} labels={LABELS} errorFlow="other" />
		);

		await user.click(button());
		expect(button()).toHaveAccessibleName(LABELS.sending);
		expect(button()).toHaveAttribute('aria-disabled', 'true');
		await user.click(button());

		expect(send).toHaveBeenCalledOnce();
	});

	it.each([
		['signedIn', en.AUTH.LOGIN_REQUIRED],
		// the server's own text
		['other', 'Access token required'],
	] as const)(
		"reads a failure with its user's error flow (%s), and lets them retry at once",
		async (errorFlow, message) => {
			// a 401 with no code: what it means depends on the flow
			send.mockRejectedValue(new ApiError(401, 'Access token required'));
			const user = setupUser();
			renderWithProviders(
				<ResendButton send={send} labels={LABELS} errorFlow={errorFlow} />
			);

			await user.click(button());

			expect(await screen.findByRole('alert')).toHaveTextContent(message);
			expect(screen.getByRole('status')).toBeEmptyDOMElement();
			// nothing went out, so there's nothing to wait for
			expect(button()).toHaveAccessibleName(LABELS.send);
			expect(button()).toHaveAttribute('aria-disabled', 'false');
		}
	);
});
