import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { FormError } from '@/components/common/form/FormError';
import { buttonVariants } from '@/components/ui/buttonVariants';
import { useResendWait } from '@/hooks/useResendWait';
import { cn } from '@/lib/utils';
import { useResendVerificationMutation } from '@/store/api/authEndpoints';
import { authErrorMessage } from '@/utils/auth/authErrors';

interface ResendVerificationProps {
	justSent?: boolean;
}

/**
 * A button that emails the signed-in account a new verification link, with
 * what happened under it. After an email goes out it waits 30 seconds
 * (`useResendWait`), counting down on the button, before offering another.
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

	const { secondsLeft, isWaiting, startWait } = useResendWait(justSent);
	const [sent, setSent] = useState(false);
	// What the last attempt threw, kept as thrown so its message follows a
	// change of language. Wrapped: anything can be thrown, even `undefined`.
	const [failure, setFailure] = useState<{ error: unknown } | null>(null);

	/** Asks for another email, unless one is on its way or just went out. */
	const handleClick = async () => {
		if (isWaiting || isSending) return;

		setSent(false);
		setFailure(null);
		try {
			await resend().unwrap();
			setSent(true);
			startWait();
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
		// No gap: each message brings its own space, only while it has text.
		// A gap would also space the empty status line (8 px too many).
		<div className="flex flex-col">
			{/* Always in the page, empty until an email goes out: screen
			    readers announce text that appears in a live region that was
			    already there, not reliably one that appears with its text. */}
			<p role="status" className="text-sm text-success not-empty:mb-2">
				{sent ? t('AUTH.VERIFY_RESEND_SUCCESS') : null}
			</p>
			<FormError
				className="mb-2"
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
