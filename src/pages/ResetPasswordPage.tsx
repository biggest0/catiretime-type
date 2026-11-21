import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router-dom';

import { postForgotPassword } from '@/api/authApi';
import { FormError } from '@/components/common/form/FormError';
import { TextField } from '@/components/common/form/TextField';
import { SectionHeader } from '@/components/common/layout/SectionHeader';
import { PageMeta } from '@/components/common/seo/PageMeta';
import { buttonVariants } from '@/components/ui/buttonVariants';
import { PAGE_ROUTES } from '@/constants/routes';
import { useResendWait } from '@/hooks/useResendWait';
import { cn } from '@/lib/utils';
import { focusPageStart } from '@/utils/a11y/pageFocus';
import { authErrorMessage } from '@/utils/auth/authErrors';
import { emailFromResetPageState } from '@/utils/auth/passwordReset';

/** A link inside a line of text: underlined, since colour alone isn't a cue. */
const TEXT_LINK = 'text-brand underline underline-offset-4';

/** The classes of a button that stays focusable while it's unavailable. */
const BUTTON = cn(
	buttonVariants(),
	'aria-disabled:cursor-not-allowed aria-disabled:opacity-50'
);

/**
 * The forgot-password page (`/reset-password`): the visitor gives their
 * email and the server sends a link to choose a new password. The form
 * starts with the email typed on the login page, if any (owner AZ1).
 *
 * The server answers the same whether or not the email has an account, so
 * the page never says a link was sent, only that one is on its way if the
 * account exists. Then it offers to send the link again after 30 seconds
 * (owner AY1).
 *
 * @returns The page.
 */
export default function ResetPasswordPage() {
	const { t } = useTranslation();
	const location = useLocation();

	const [email, setEmail] = useState(() =>
		emailFromResetPageState(location.state)
	);
	const [missing, setMissing] = useState(false);
	// What the last request threw, kept as thrown so its message follows a
	// change of language. Wrapped: anything can be thrown, even `undefined`.
	const [failure, setFailure] = useState<{ error: unknown } | null>(null);
	const [isSending, setIsSending] = useState(false);
	// the address the link went to, once the server has answered
	const [sentTo, setSentTo] = useState<string | null>(null);

	const emailRef = useRef<HTMLInputElement>(null);

	// The form, and the button that had focus, are gone: start the visitor
	// at the new view's heading.
	useEffect(() => {
		if (sentTo !== null) focusPageStart();
	}, [sentTo]);

	if (sentTo !== null) return <ResetLinkSent email={sentTo} />;

	/** @param event - The form's submit. */
	const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
		event.preventDefault();
		// the button stays focusable while a request is out, so guard here
		if (isSending) return;

		setFailure(null);
		// spaces around an email are never meant (a pasted no-break space
		// gets through the browser's own trimming)
		const address = email.trim();
		if (address === '') {
			setMissing(true);
			emailRef.current?.focus();
			return;
		}

		setIsSending(true);
		try {
			await postForgotPassword(address);
			setSentTo(address);
		} catch (error) {
			setFailure({ error });
		} finally {
			setIsSending(false);
		}
	};

	return (
		<section className="py-6">
			{/* nothing here for a search engine */}
			<PageMeta title={t('SEO.RESET_PASSWORD.TITLE')} noindex />
			<SectionHeader title={t('PAGES.RESET_PASSWORD.TITLE')} as="h1" />

			<div className="max-w-sm pt-2">
				<p className="mb-4 text-foreground-secondary">
					{t('AUTH.RESET_PASSWORD_SUBTITLE')}
				</p>
				{/* noValidate: the page shows its own message, in the UI
				    language, instead of the browser's bubble */}
				<form
					className="flex flex-col gap-4"
					onSubmit={handleSubmit}
					noValidate
				>
					<TextField
						ref={emailRef}
						label={t('AUTH.EMAIL')}
						type="email"
						name="email"
						autoComplete="email"
						required
						value={email}
						onChange={(event) => {
							setEmail(event.target.value);
							setMissing(false);
						}}
						error={missing ? t('AUTH.EMAIL_REQUIRED') : undefined}
					/>

					<FormError
						message={failure ? authErrorMessage(t, failure.error) : null}
					/>

					{/* aria-disabled, not disabled: a disabled button loses
					    keyboard focus. handleSubmit ignores the extra clicks. */}
					<button type="submit" aria-disabled={isSending} className={BUTTON}>
						{isSending
							? t('AUTH.SENDING_RESET_LINK')
							: t('AUTH.SEND_RESET_LINK')}
					</button>
				</form>

				<p className="mt-6 text-sm">
					<Link to={PAGE_ROUTES.LOGIN} className={TEXT_LINK}>
						{t('AUTH.BACK_TO_LOGIN')}
					</Link>
				</p>
			</div>
		</section>
	);
}

interface ResetLinkSentProps {
	email: string;
}

/**
 * The view after the request: where the link went, if the account exists,
 * and a button to send it again once 30 seconds have passed.
 *
 * @param props.email - The address the visitor gave, trimmed.
 * @returns The check-your-inbox view.
 */
function ResetLinkSent({ email }: ResetLinkSentProps) {
	const { t } = useTranslation();
	// a link just went out: start with the wait
	const { secondsLeft, isWaiting, startWait } = useResendWait(true);
	const [isSending, setIsSending] = useState(false);
	const [resent, setResent] = useState(false);
	const [failure, setFailure] = useState<{ error: unknown } | null>(null);

	/** Asks for the link again, unless a request is out or just went. */
	const handleResend = async () => {
		if (isWaiting || isSending) return;

		setResent(false);
		setFailure(null);
		setIsSending(true);
		try {
			await postForgotPassword(email);
			setResent(true);
			startWait();
		} catch (error) {
			setFailure({ error });
		} finally {
			setIsSending(false);
		}
	};

	let label = t('AUTH.RESEND_RESET_LINK');
	if (isSending) label = t('AUTH.SENDING_RESET_LINK');
	else if (isWaiting) label = t('AUTH.RESEND_IN', { seconds: secondsLeft });

	return (
		<section className="py-6">
			<PageMeta title={t('SEO.RESET_PASSWORD.TITLE')} noindex />
			<SectionHeader title={t('PAGES.RESET_PASSWORD.SENT_TITLE')} as="h1" />

			<div className="flex max-w-sm flex-col gap-4 pt-2 text-foreground-secondary">
				{/* the address as text, so a typo shows; a long one wraps
				    anywhere instead of widening the page */}
				<p className="wrap-anywhere">{t('AUTH.RESET_EMAIL_SENT', { email })}</p>

				<div className="flex flex-col gap-2">
					{/* Always in the page, empty until the link goes out again:
					    a live region is announced when its text changes, not
					    reliably when it appears with its text. */}
					<p role="status" className="text-sm text-success">
						{resent ? t('AUTH.RESET_LINK_RESENT') : null}
					</p>
					<FormError
						message={failure ? authErrorMessage(t, failure.error) : null}
					/>
					{/* aria-disabled, not disabled: the button the visitor just
					    pressed keeps keyboard focus while it waits */}
					<button
						type="button"
						onClick={handleResend}
						aria-disabled={isWaiting || isSending}
						className={BUTTON}
					>
						{label}
					</button>
				</div>

				<p className="text-sm">
					<Link to={PAGE_ROUTES.LOGIN} className={TEXT_LINK}>
						{t('AUTH.BACK_TO_LOGIN')}
					</Link>
				</p>
			</div>
		</section>
	);
}
