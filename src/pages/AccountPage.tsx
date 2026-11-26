import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { ResendVerification } from '@/components/common/auth/ResendVerification';
import { SectionHeader } from '@/components/common/layout/SectionHeader';
import { PageMeta } from '@/components/common/seo/PageMeta';
import { buttonVariants } from '@/components/ui/buttonVariants';
import { useAuth } from '@/hooks/useAuth';
import { cn } from '@/lib/utils';

/**
 * The account page (`/account`): the signed-in visitor's email and a button
 * to log out. While the backend says the email isn't verified, it says so
 * under the address and offers a new link (owner BE1); a verified email, or
 * one the backend said nothing about, shows nothing more (owner BK1).
 * `RequireAuth` shows it only to a signed-in visitor, and sends
 * them to the home page once they've logged out (owner BF1, BG1), in place
 * of this page in the history, so Back doesn't return to an account that's
 * no longer signed in.
 *
 * @returns The account page.
 */
export default function AccountPage() {
	const { t } = useTranslation();
	const { user, logout } = useAuth();
	const [isLoggingOut, setIsLoggingOut] = useState(false);
	// false only when the backend said so: missing means it didn't say
	const isUnverified = user?.emailVerified === false;

	/** Signs out; the guard then leaves the page. */
	const handleLogout = async () => {
		// the button stays focusable while the request is out, so guard here
		if (isLoggingOut) return;

		setIsLoggingOut(true);
		// never throws: it signs out here even when the server can't be told
		await logout();
	};

	return (
		<section className="py-6">
			{/* a visitor's own page: kept out of search results */}
			<PageMeta title={t('SEO.ACCOUNT.TITLE')} noindex />
			<SectionHeader title={t('PAGES.ACCOUNT.TITLE')} as="h1" />

			{/* always a user here (the guard): the check is for the type */}
			{user && (
				<div className="flex max-w-sm flex-col gap-6 pt-2">
					<dl>
						<dt className="text-sm text-muted-foreground">{t('AUTH.EMAIL')}</dt>
						{/* a long address wraps anywhere instead of widening the page */}
						<dd className="wrap-anywhere text-foreground-secondary">
							{user.email}
						</dd>
						{/* a second line about the same address */}
						{isUnverified && (
							<dd className="text-sm text-warning">
								{t('AUTH.EMAIL_NOT_VERIFIED')}
							</dd>
						)}
					</dl>

					{isUnverified && <ResendVerification />}

					{/* aria-disabled, not disabled: a disabled button loses
					    keyboard focus. handleLogout ignores the extra clicks. */}
					<button
						type="button"
						onClick={handleLogout}
						aria-disabled={isLoggingOut}
						className={cn(
							buttonVariants({ variant: 'outline' }),
							'aria-disabled:cursor-not-allowed aria-disabled:opacity-50'
						)}
					>
						{isLoggingOut ? t('AUTH.LOGGING_OUT') : t('AUTH.LOGOUT')}
					</button>
				</div>
			)}
		</section>
	);
}
