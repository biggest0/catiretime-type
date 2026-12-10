import { useState, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';

import { LoadingOverlay } from '@/components/common/feedback/LoadingOverlay';
import { PAGE_ROUTES } from '@/constants/routes';
import { useAuth } from '@/hooks/useAuth';
import { useLanguage } from '@/hooks/useLanguage';
import { localePath } from '@/i18n/languageAddress';
import type { LoginPageState } from '@/utils/auth/loginReturn';

interface RequireAuthProps {
	children: ReactNode;
}

/**
 * Shows a page only to a signed-in visitor. Wrap the page in `App.tsx`:
 * `<Route path={…} element={<RequireAuth><XPage /></RequireAuth>} />`.
 *
 * - While the startup session check runs: the loading cat, however long the
 *   server takes to answer (owner BH3). Never a guess, even with a saved
 *   user: the check isn't cut short (cancelling it would cost the session,
 *   plan O3).
 * - A visitor who arrives signed out goes to the login page, in place of
 *   this page in the history, with the page to come back to.
 * - A visitor who signs out while on the page (Log Out, or the session
 *   ending) goes to the home page instead (owner BG1): the page isn't theirs
 *   to see any more, and there's nothing to come back to.
 *
 * Only what the page shows is guarded: the backend checks the session on
 * every request that needs one.
 *
 * @param props.children - The page that needs a signed-in visitor.
 * @returns The page, the loading cat, or a redirect.
 */
export function RequireAuth({ children }: RequireAuthProps) {
	const { isAuthenticated, isLoading } = useAuth();
	const location = useLocation();
	const language = useLanguage();
	const canShowPage = !isLoading && isAuthenticated;

	// Whether the page has been shown: a sign-out after that happened on the
	// page. Set while rendering (React's pattern for remembering something
	// from an earlier render), so the render that signs out already knows.
	const [hasShownPage, setHasShownPage] = useState(false);
	if (canShowPage && !hasShownPage) setHasShownPage(true);

	let content: ReactNode = null;
	if (canShowPage) {
		content = children;
	} else if (!isLoading && hasShownPage) {
		// the home page in the visitor's language (plan 4.6, CK)
		content = <Navigate to={localePath(PAGE_ROUTES.HOME, language)} replace />;
	} else if (!isLoading) {
		// the page to come back to, as the header's login link gives it
		const loginState: LoginPageState = {
			from: `${location.pathname}${location.search}${location.hash}`,
		};
		content = <Navigate to={PAGE_ROUTES.LOGIN} replace state={loginState} />;
	}

	return (
		<>
			{/* always rendered, so it fades out when the check answers */}
			<LoadingOverlay loading={isLoading} />
			{content}
		</>
	);
}
