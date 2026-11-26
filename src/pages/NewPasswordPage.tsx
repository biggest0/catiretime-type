import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';

import { ApiError, postResetPassword } from '@/api/authApi';
import { FormError } from '@/components/common/form/FormError';
import { PasswordRules } from '@/components/common/form/PasswordRules';
import { TextField } from '@/components/common/form/TextField';
import { SectionHeader } from '@/components/common/layout/SectionHeader';
import { PageMeta } from '@/components/common/seo/PageMeta';
import { buttonVariants } from '@/components/ui/buttonVariants';
import { PAGE_ROUTES } from '@/constants/routes';
import { useAuth } from '@/hooks/useAuth';
import { cn } from '@/lib/utils';
import { focusPageStart } from '@/utils/a11y/pageFocus';
import { authErrorMessage } from '@/utils/auth/authErrors';
import {
	newPasswordProblems,
	type NewPasswordProblems,
} from '@/utils/auth/passwordRules';

/** A link inside a line of text: underlined, since colour alone isn't a cue. */
const TEXT_LINK = 'text-brand underline underline-offset-4';

const NO_PROBLEMS: NewPasswordProblems = { password: null, confirmation: null };

/**
 * Where the password-reset email's link lands (`/reset-password/<token>`):
 * the new password (its rules shown from the start, as on the register
 * page) and the same again. The form is checked before sending, each
 * problem under its field with focus on the first.
 *
 * Once the password is changed, the server has ended every session of the
 * account and signed nobody in, so the page says so and leads to the login
 * page (owner BA1). A visitor signed in on this browser is signed out here
 * too, so the page and the server agree (owner BB1).
 *
 * @returns The page.
 */
export default function NewPasswordPage() {
	const { t } = useTranslation();
	const { token = '' } = useParams<{ token: string }>();
	const { isAuthenticated, logout } = useAuth();

	const [password, setPassword] = useState('');
	const [confirmation, setConfirmation] = useState('');
	const [problems, setProblems] = useState<NewPasswordProblems>(NO_PROBLEMS);
	// What the last request threw, kept as thrown so its message follows a
	// change of language. Wrapped: anything can be thrown, even `undefined`.
	const [failure, setFailure] = useState<{ error: unknown } | null>(null);
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [changed, setChanged] = useState(false);

	const passwordRef = useRef<HTMLInputElement>(null);
	const confirmationRef = useRef<HTMLInputElement>(null);

	// The form, and the button that had focus, are gone: start the visitor
	// at the new view's heading.
	useEffect(() => {
		if (changed) focusPageStart();
	}, [changed]);

	if (changed) return <PasswordChanged />;

	/** @param event - The form's submit. */
	const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
		event.preventDefault();
		// the button stays focusable while a request is out, so guard here
		if (isSubmitting) return;

		setFailure(null);
		const found = newPasswordProblems(password, confirmation);
		setProblems(found);
		// a field's message is read out when the field has focus
		if (found.password) return passwordRef.current?.focus();
		if (found.confirmation) return confirmationRef.current?.focus();

		setIsSubmitting(true);
		try {
			await postResetPassword(token, password);
			// The server ended every session of the account, maybe this
			// browser's too: sign out here as well, or the page would show a
			// session that's gone (it can't tell whose account the link is
			// for, so it signs out whoever is signed in). When that request
			// fails, the change still worked and its view still shows: the
			// session the logout would end is already gone on the server, so
			// the next session check signs this tab out (owner BM1).
			if (isAuthenticated) await logout().catch(() => {});
			setChanged(true);
		} catch (error) {
			setFailure({ error });
		} finally {
			setIsSubmitting(false);
		}
	};

	// the link itself was refused (unknown, used or expired): no password
	// will work with it, so offer a new one
	const linkRefused =
		failure !== null &&
		failure.error instanceof ApiError &&
		failure.error.status === 401;

	return (
		<section className="py-6">
			{/* a one-time address: nothing for a search engine */}
			<PageMeta title={t('SEO.NEW_PASSWORD.TITLE')} noindex />
			<SectionHeader title={t('PAGES.NEW_PASSWORD.TITLE')} as="h1" />

			<div className="max-w-sm pt-2">
				{/* noValidate: the page shows its own messages, in the UI
				    language, instead of the browser's bubbles */}
				<form
					className="flex flex-col gap-4"
					onSubmit={handleSubmit}
					noValidate
				>
					<TextField
						ref={passwordRef}
						label={t('AUTH.NEW_PASSWORD')}
						type="password"
						name="password"
						autoComplete="new-password"
						required
						value={password}
						onChange={(event) => {
							setPassword(event.target.value);
							setProblems((current) => ({ ...current, password: null }));
						}}
						error={problems.password ? t(problems.password) : undefined}
						hint={<PasswordRules password={password} />}
					/>
					<TextField
						ref={confirmationRef}
						label={t('AUTH.CONFIRM_NEW_PASSWORD')}
						type="password"
						name="confirmation"
						autoComplete="new-password"
						required
						value={confirmation}
						onChange={(event) => {
							setConfirmation(event.target.value);
							setProblems((current) => ({ ...current, confirmation: null }));
						}}
						error={problems.confirmation ? t(problems.confirmation) : undefined}
					/>

					<FormError
						message={failure ? authErrorMessage(t, failure.error) : null}
					/>
					{linkRefused && (
						<p className="text-sm">
							<Link to={PAGE_ROUTES.RESET_PASSWORD} className={TEXT_LINK}>
								{t('AUTH.REQUEST_NEW_LINK')}
							</Link>
						</p>
					)}

					{/* aria-disabled, not disabled: a disabled button loses
					    keyboard focus. handleSubmit ignores the extra clicks. */}
					<button
						type="submit"
						aria-disabled={isSubmitting}
						className={cn(
							buttonVariants(),
							'aria-disabled:cursor-not-allowed aria-disabled:opacity-50'
						)}
					>
						{isSubmitting
							? t('AUTH.RESETTING_PASSWORD')
							: t('AUTH.RESET_PASSWORD')}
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

/**
 * The password is changed: every session of the account has ended, so the
 * visitor logs in again with it (owner BA1).
 *
 * @returns The success view.
 */
function PasswordChanged() {
	const { t } = useTranslation();

	return (
		<section className="py-6">
			<PageMeta title={t('SEO.NEW_PASSWORD.TITLE')} noindex />
			<SectionHeader title={t('PAGES.NEW_PASSWORD.SUCCESS_TITLE')} as="h1" />

			<div className="flex max-w-sm flex-col gap-4 pt-2 text-foreground-secondary">
				<p>{t('AUTH.RESET_SUCCESS')}</p>
				<p>{t('AUTH.RESET_SIGNED_OUT')}</p>
				<Link to={PAGE_ROUTES.LOGIN} className={buttonVariants()}>
					{t('AUTH.RESET_GO_TO_LOGIN')}
				</Link>
			</div>
		</section>
	);
}
