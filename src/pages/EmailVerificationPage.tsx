import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';

import { postVerifyEmail } from '@/api/authApi';
import { ResendVerification } from '@/components/common/auth/ResendVerification';
import { FormError } from '@/components/common/form/FormError';
import { SectionHeader } from '@/components/common/layout/SectionHeader';
import { PageMeta } from '@/components/common/seo/PageMeta';
import { buttonVariants } from '@/components/ui/buttonVariants';
import { VERIFIED_EMAIL_TOKEN } from '@/constants/keys';
import { PAGE_ROUTES } from '@/constants/routes';
import { useAuth } from '@/hooks/useAuth';
import { useLanguage } from '@/hooks/useLanguage';
import { localePath } from '@/i18n/languageAddress';
import { authErrorMessage } from '@/utils/auth/authErrors';
import type { LoginPageState } from '@/utils/auth/loginReturn';

/**
 * What the verification request answered: verified, or what it threw (kept
 * as thrown, so its message follows a change of language).
 */
type Answer = { verified: true } | { verified: false; error: unknown };

/**
 * Checks whether this tab has already had this token accepted: the page is
 * being reloaded after the link worked.
 *
 * @param token - The link's token.
 * @returns `true` when it's the token saved after it worked; `false` for
 *   any other, or when storage is blocked.
 */
function wasVerifiedHere(token: string): boolean {
	try {
		return sessionStorage.getItem(VERIFIED_EMAIL_TOKEN) === token;
	} catch {
		return false;
	}
}

/**
 * Notes, for this tab, that the token worked.
 *
 * @param token - The link's token, now spent.
 */
function rememberVerified(token: string): void {
	try {
		sessionStorage.setItem(VERIFIED_EMAIL_TOKEN, token);
	} catch {
		// blocked storage: a reload asks the backend again, and is refused
	}
}

/**
 * Where the verification email's link lands (`/account/verification?token=…`).
 * It sends the token to the backend once, then says the email is verified,
 * with links to the home and account pages (owner); or says the link didn't
 * work, with a way to get a new one (`NewLinkOffer`).
 *
 * After a success it asks the server for the signed-in user again
 * (`refreshUser`, owner BL1): the account page would otherwise still say
 * "Not verified yet" in this tab.
 *
 * The token works once, so the tab remembers it once it has worked: a
 * reload, or a phone reopening the tab, says "verified" again instead of
 * sending the spent token and saying the link failed.
 *
 * The heading and the status line stay in place while the answer comes in,
 * so a screen reader announces the change from "Verifying..." to the result
 * (a failure comes in `FormError`, which is announced as it appears).
 *
 * @returns The page.
 */
export default function EmailVerificationPage() {
	const { t } = useTranslation();
	const language = useLanguage();
	const { refreshUser } = useAuth();
	const [searchParams] = useSearchParams();
	const token = searchParams.get('token');
	const [verifiedBefore] = useState(
		() => token !== null && wasVerifiedHere(token)
	);
	const [answer, setAnswer] = useState<Answer | null>(null);
	// The token works once, and React runs effects twice in development
	// (StrictMode). A ref survives that second run, so the token is sent
	// once; a second request would be refused and could arrive last.
	const started = useRef(false);

	useEffect(() => {
		if (started.current) return;
		started.current = true;
		// nothing to send, or already sent from this tab (a reload)
		if (token === null || verifiedBefore) return;

		postVerifyEmail(token).then(
			() => {
				rememberVerified(token);
				setAnswer({ verified: true });
				// the store decides: it asks nothing when nobody is signed in
				void refreshUser();
			},
			(error: unknown) => setAnswer({ verified: false, error })
		);
	}, [token, verifiedBefore, refreshUser]);

	// what the page says, by what it knows about the link
	let title = t('PAGES.VERIFY_EMAIL.TITLE');
	let status: string | null = null;
	let failure: string | null = null;
	let next: ReactNode = null;
	if (verifiedBefore || answer?.verified) {
		title = t('PAGES.VERIFY_EMAIL.SUCCESS_TITLE');
		status = t('AUTH.VERIFY_SUCCESS');
		next = (
			<div className="flex flex-wrap gap-2">
				{/* the home page in the visitor's language (plan 4.6, CK) */}
				<Link
					to={localePath(PAGE_ROUTES.HOME, language)}
					className={buttonVariants()}
				>
					{t('AUTH.VERIFY_GO_HOME')}
				</Link>
				<Link
					to={PAGE_ROUTES.ACCOUNT}
					className={buttonVariants({ variant: 'outline' })}
				>
					{t('AUTH.VERIFY_GO_TO_ACCOUNT')}
				</Link>
			</div>
		);
	} else if (token === null) {
		// a cut-short link, or back here after logging in (`NewLinkOffer`)
		failure = t('AUTH.VERIFY_FAILED');
		next = <NewLinkOffer />;
	} else if (answer === null) {
		status = t('AUTH.VERIFY_VERIFYING');
	} else {
		failure = authErrorMessage(t, answer.error);
		next = <NewLinkOffer />;
	}

	return (
		<section className="py-6">
			<PageMeta title={t('SEO.VERIFY_EMAIL.TITLE')} noindex />
			<SectionHeader title={title} as="h1" />
			<div className="flex max-w-sm flex-col gap-4 pt-2 text-foreground-secondary">
				{/* One item, so the empty one adds no gap. The status line is
				    always there: a live region is announced when its text
				    changes, not reliably when it appears with its text. */}
				<div>
					<p role="status">{status}</p>
					<FormError message={failure} />
				</div>
				{next}
			</div>
		</section>
	);
}

/**
 * How to get a new link after one didn't work. The backend sends one only
 * to a signed-in account, so a visitor who isn't signed in gets a "Log In"
 * link that brings them back here (without the token, which didn't work),
 * where the resend button then shows (owner AW1). Nothing shows until the
 * startup session check has answered.
 *
 * @returns The resend button, the login link, or nothing yet.
 */
function NewLinkOffer() {
	const { t } = useTranslation();
	const { isAuthenticated, isLoading } = useAuth();

	if (isLoading) return null;
	if (isAuthenticated) return <ResendVerification />;

	const loginState: LoginPageState = { from: PAGE_ROUTES.VERIFY_EMAIL };
	return (
		<div className="flex flex-col gap-2">
			<p>{t('AUTH.VERIFY_LOGIN_FOR_LINK')}</p>
			<Link
				to={PAGE_ROUTES.LOGIN}
				state={loginState}
				className={buttonVariants()}
			>
				{t('AUTH.LOGIN')}
			</Link>
		</div>
	);
}
