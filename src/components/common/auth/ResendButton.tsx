import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { FormError } from '@/components/common/form/FormError';
import { buttonVariants } from '@/components/ui/buttonVariants';
import { useResendWait } from '@/hooks/useResendWait';
import { cn } from '@/lib/utils';
import { authErrorMessage, type AuthErrorFlow } from '@/utils/auth/authErrors';

/** What the button and its status line say, already translated. */
interface ResendLabels {
	/** The button, ready to send ("Resend Verification Email"). */
	send: string;
	/** The button while the request is out ("Sending..."). */
	sending: string;
	/** The button while it waits ("Resend in 30s"). */
	wait: (seconds: number) => string;
	/** The status line, once an email went out ("Verification email sent!"). */
	sent: string;
}

interface ResendButtonProps {
	send: () => Promise<unknown>;
	labels: ResendLabels;
	errorFlow: AuthErrorFlow;
	justSent?: boolean;
}

/**
 * A button that sends an email again (a verification link, a reset link),
 * with what happened above it. After an email goes out it waits 30 seconds
 * (`useResendWait`), counting down on the button, before offering another,
 * and it ignores clicks while it waits or sends.
 *
 * The button is only marked unavailable then (`aria-disabled`): a disabled
 * button would drop the keyboard focus of the visitor who just pressed it.
 *
 * @param props.send - Sends the email: resolves once the server has taken
 *   it, throws what an auth call throws (an `ApiError`, fetch's
 *   `TypeError`, an RTK Query error from `.unwrap()`).
 * @param props.labels - What the button and its status line say.
 * @param props.errorFlow - How `authErrorMessage` reads a failure:
 *   `'signedIn'` for a call that needs a session, `'other'` otherwise.
 * @param props.justSent - An email went out a moment ago: start with the
 *   wait.
 * @returns The button and its messages.
 */
export function ResendButton({
	send,
	labels,
	errorFlow,
	justSent = false,
}: ResendButtonProps) {
	const { t } = useTranslation();
	const { secondsLeft, isWaiting, startWait } = useResendWait(justSent);
	const [isSending, setIsSending] = useState(false);
	const [sent, setSent] = useState(false);
	// What the last attempt threw, kept as thrown so its message follows a
	// change of language. Wrapped: anything can be thrown, even `undefined`.
	const [failure, setFailure] = useState<{ error: unknown } | null>(null);

	/** Sends the email again, unless one is on its way or just went out. */
	const handleClick = async () => {
		if (isWaiting || isSending) return;

		setSent(false);
		setFailure(null);
		setIsSending(true);
		try {
			await send();
			setSent(true);
			startWait();
		} catch (error) {
			setFailure({ error });
		} finally {
			setIsSending(false);
		}
	};

	let label = labels.send;
	if (isSending) label = labels.sending;
	else if (isWaiting) label = labels.wait(secondsLeft);

	return (
		// No gap: each message brings its own space, only while it has text.
		// A gap would also space the empty status line (8 px too many).
		<div className="flex flex-col">
			{/* Always in the page, empty until an email goes out: screen
			    readers announce text that appears in a live region that was
			    already there, not reliably one that appears with its text. */}
			<p role="status" className="text-sm text-success not-empty:mb-2">
				{sent ? labels.sent : null}
			</p>
			<FormError
				className="mb-2"
				message={failure ? authErrorMessage(t, failure.error, errorFlow) : null}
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
