import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { FormError } from '@/components/common/form/FormError';
import { buttonVariants } from '@/components/ui/buttonVariants';
import { cn } from '@/lib/utils';
import { useResendVerificationMutation } from '@/store/api/authEndpoints';
import { authErrorMessage } from '@/utils/auth/authErrors';

/** How long to wait after an email went out before offering another. */
const RESEND_WAIT_MS = 30_000;

interface ResendVerificationProps {
	justSent?: boolean;
}

/**
 * A button that emails the signed-in account a new verification link, with
 * what happened under it. After an email goes out it waits 30 seconds,
 * counting down on the button, before offering another, so a visitor who
 * clicks again at once doesn't get a pile of emails.
 *
 * The seconds left are worked out from the clock, not counted down one per
 * timer tick: a phone pauses a background tab's timers while the visitor
 * reads their email, and a tick-by-tick count would resume where it stopped.
 *
 * The button is only marked unavailable while it waits or sends
 * (`aria-disabled`): a disabled button would drop the keyboard focus of the
 * visitor who just pressed it. Its click handler ignores those clicks.
 *
 * @param props.justSent - An email went out a moment ago (the account was
 *   just made): start with the wait.
 * @returns The button and its messages.
 */
export function ResendVerification({
	justSent = false,
}: ResendVerificationProps) {
	const { t } = useTranslation();
	const [resend, { isLoading: isSending }] = useResendVerificationMutation();

	// when another email may be asked for (0: now), and the time the page
	// last looked at
	const [availableAt, setAvailableAt] = useState(() =>
		justSent ? Date.now() + RESEND_WAIT_MS : 0
	);
	const [now, setNow] = useState(() => Date.now());
	const [sent, setSent] = useState(false);
	// What the last attempt threw, kept as thrown so its message follows a
	// change of language. Wrapped: anything can be thrown, even `undefined`.
	const [failure, setFailure] = useState<{ error: unknown } | null>(null);

	const secondsLeft = Math.max(0, Math.ceil((availableAt - now) / 1000));
	const isWaiting = secondsLeft > 0;

	// while waiting, look at the clock every second, which redraws the count
	useEffect(() => {
		if (!isWaiting) return;
		const timer = setInterval(() => setNow(Date.now()), 1000);
		return () => clearInterval(timer);
	}, [isWaiting]);

	/** Asks for another email, unless one is on its way or just went out. */
	const handleClick = async () => {
		if (isWaiting || isSending) return;

		setSent(false);
		setFailure(null);
		try {
			await resend().unwrap();
			setSent(true);
			const sentAt = Date.now();
			setAvailableAt(sentAt + RESEND_WAIT_MS);
			setNow(sentAt);
		} catch (error) {
			setFailure({ error });
		}
	};

	let label = t('AUTH.VERIFY_RESEND');
	if (isSending) label = t('AUTH.VERIFY_RESENDING');
	else if (isWaiting) {
		label = t('AUTH.VERIFY_RESEND_IN', { seconds: secondsLeft });
	}

	return (
		<div className="flex flex-col gap-2">
			{/* Always in the page, empty until an email goes out: screen
			    readers announce text that appears in a live region that was
			    already there, not reliably one that appears with its text. */}
			<p role="status" className="text-sm text-success">
				{sent ? t('AUTH.VERIFY_RESEND_SUCCESS') : null}
			</p>
			<FormError
				message={
					failure ? authErrorMessage(t, failure.error, 'signedIn') : null
				}
			/>
			<button
				type="button"
				onClick={handleClick}
				aria-disabled={isWaiting || isSending}
				className={cn(
					buttonVariants(),
					'aria-disabled:cursor-not-allowed aria-disabled:opacity-50'
				)}
			>
				{label}
			</button>
		</div>
	);
}
