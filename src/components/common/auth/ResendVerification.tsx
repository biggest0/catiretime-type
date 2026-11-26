import { useTranslation } from 'react-i18next';

import { ResendButton } from '@/components/common/auth/ResendButton';
import { useResendVerificationMutation } from '@/store/api/authEndpoints';

interface ResendVerificationProps {
	justSent?: boolean;
}

/**
 * Emails the signed-in account a new verification link: `ResendButton`
 * with the resend call and its labels. The call needs a session, so it
 * goes through RTK Query (an expired access cookie is refreshed and the
 * call retried), and a 401 it still gets means "log in" (`'signedIn'`).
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

	return (
		<ResendButton
			send={() => resend().unwrap()}
			labels={{
				send: t('AUTH.VERIFY_RESEND'),
				sending: t('AUTH.VERIFY_RESENDING'),
				wait: (seconds) => t('AUTH.VERIFY_RESEND_IN', { seconds }),
				sent: t('AUTH.VERIFY_RESEND_SUCCESS'),
			}}
			errorFlow="signedIn"
			justSent={justSent}
		/>
	);
}
