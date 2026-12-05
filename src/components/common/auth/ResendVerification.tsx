import { useTranslation } from 'react-i18next';

import { ResendButton } from '@/components/common/auth/ResendButton';
import { useAuth } from '@/hooks/useAuth';
import { useResendVerificationMutation } from '@/store/api/authEndpoints';
import { authErrorCode } from '@/utils/auth/authErrors';

interface ResendVerificationProps {
	justSent?: boolean;
}

/**
 * Emails the signed-in account a new verification link: `ResendButton`
 * with the resend call and its labels. The call needs a session, so it
 * goes through RTK Query (an expired access cookie is refreshed and the
 * call retried), and a 401 it still gets means "log in" (`'signedIn'`).
 *
 * "Already verified" means the account the page holds is out of date (the
 * email was verified on another device): it asks for the account again
 * (`refreshUser`) before the message shows, so the account page, which
 * offers this button only to an unverified account, takes it away instead
 * of saying "not verified" above "already verified" (CA).
 *
 * @param props.justSent - An email went out a moment ago (the account was
 *   just made): start with the wait.
 * @returns The button and its messages.
 */
export function ResendVerification({
	justSent = false,
}: ResendVerificationProps) {
	const { t } = useTranslation();
	const [resend] = useResendVerificationMutation();
	const { refreshUser } = useAuth();

	/** Sends a new link; on "already verified", updates the account first. */
	const send = async () => {
		try {
			await resend().unwrap();
		} catch (error) {
			// refreshUser never throws; the button then shows the message
			// wherever it's still on the page (the verification page)
			if (authErrorCode(error) === 'EMAIL_ALREADY_VERIFIED') {
				await refreshUser();
			}
			throw error;
		}
	};

	return (
		<ResendButton
			send={send}
			labels={{
				send: t('AUTH.VERIFY_RESEND'),
				sending: t('AUTH.VERIFY_RESENDING'),
				// `count` picks the singular or the plural (_one, _other)
				wait: (seconds) => t('AUTH.VERIFY_RESEND_IN', { count: seconds }),
				sent: t('AUTH.VERIFY_RESEND_SUCCESS'),
			}}
			errorFlow="signedIn"
			justSent={justSent}
		/>
	);
}
