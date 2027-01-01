import { lazy, Suspense, type ReactNode } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';

import { RequireAuth } from '@/components/common/auth/RequireAuth';
import { LoadingOverlay } from '@/components/common/feedback/LoadingOverlay';
import { RouteErrorBoundary } from '@/components/common/feedback/RouteErrorBoundary';
import { Footer } from '@/components/layout/footer/Footer';
import { Header } from '@/components/layout/header/Header';
import { LanguageSuggestion } from '@/components/layout/navigation/LanguageSuggestion';
import { RouteFocus } from '@/components/layout/navigation/RouteFocus';
import { ScrollToTop } from '@/components/layout/navigation/ScrollToTop';
import { SkipLink } from '@/components/layout/navigation/SkipLink';
import { PageBarProvider } from '@/contexts/PageBarProvider';
import {
	LOCALIZED_PAGES,
	PAGE_ROUTES,
	ROUTE_PATTERNS,
} from '@/constants/routes';
import { useAddressLanguage } from '@/hooks/useAddressLanguage';
import { VISITOR_LANGUAGE } from '@/i18n/config';
import { localePath } from '@/i18n/languageAddress';
import { LANGUAGES } from '@/i18n/languages';
import HomePage from '@/pages/HomePage';
import { MAIN_CONTENT_ID } from '@/utils/a11y/pageFocus';

// Every page except the home page loads on demand, from its own file, so a
// visitor downloads only the pages they open. The home page stays in the
// main file: most visits start there.
const AccountPage = lazy(() => import('@/pages/AccountPage'));
const StatsPage = lazy(() => import('@/pages/StatsPage'));
const LoginPage = lazy(() => import('@/pages/LoginPage'));
const RegisterPage = lazy(() => import('@/pages/RegisterPage'));
const GoogleCallbackPage = lazy(() => import('@/pages/GoogleCallbackPage'));
const EmailVerificationPage = lazy(
	() => import('@/pages/EmailVerificationPage')
);
const ResetPasswordPage = lazy(() => import('@/pages/ResetPasswordPage'));
const NewPasswordPage = lazy(() => import('@/pages/NewPasswordPage'));
const PrivacyPolicyPage = lazy(() => import('@/pages/PrivacyPolicyPage'));
const BrowsePage = lazy(() => import('@/pages/BrowsePage'));
const NotFoundPage = lazy(() => import('@/pages/NotFoundPage'));

/**
 * A page's routes in every language, one per address (`localePath`).
 * A plain function, not a component: `<Routes>` reads its `<Route>`
 * children directly, and a component around them would hide them.
 * caseSensitive: `/FR/` is not found, like any other address that isn't
 * one of them.
 *
 * @param page - The page's path, one of `LOCALIZED_PAGES`.
 * @param element - The page.
 * @returns One `<Route>` per language in `LANGUAGES`.
 */
function localizedRoutes(
	page: (typeof LOCALIZED_PAGES)[number],
	element: ReactNode
) {
	return LANGUAGES.map(({ code }) => (
		<Route
			key={`${page}-${code}`}
			path={localePath(page, code)}
			caseSensitive
			element={element}
		/>
	));
}

/**
 * The app: the router around the page layout. `main.tsx` renders it inside
 * the Redux store and the settings provider.
 *
 * @returns The app.
 */
export default function App() {
	return (
		<BrowserRouter>
			<AppLayout />
		</BrowserRouter>
	);
}

/**
 * Every page's frame: the skip link, the header, the current page and the
 * footer. A separate component because reading the location needs the
 * router above it.
 *
 * Two error boundaries, one inside the other. The inner one is around the
 * page only: when a page fails, the header and footer stay, so the visitor
 * can go elsewhere. The outer one is around the frame itself: if the header,
 * the footer or the menu fails, the visitor gets the same message and Reload
 * button on an otherwise empty page, where React alone would leave nothing
 * at all.
 *
 * The frame is a column at least as tall as the window, `<main>` taking the
 * room between the header and the footer (owner, Type 12.5j-4: 1a): a short
 * page has its footer at the window's bottom, a long one pushes it down.
 * `<main>` is a column too, so a page can fill that room (`flex-1`: the
 * typing page); a page's outer element stretches across it as before.
 *
 * @returns The header, the page for the current address and the footer.
 */
function AppLayout() {
	// a new key on every navigation, which clears both error boundaries
	const location = useLocation();
	// Back, Forward or a link to another language's address translates the
	// page (plan 4.6, CK)
	useAddressLanguage();

	return (
		<RouteErrorBoundary resetKey={location.key}>
			{/* the header's bar, which a page can fill with its own controls
			    (0.7.1): around the header and <main>, so both reach it */}
			<PageBarProvider>
				{/* svh: the window with the browser's bars shown, so a phone's
				    footer isn't under them, and nothing moves as they hide */}
				<div className="flex min-h-svh flex-col">
					<SkipLink />
					<Header />
					<main
						id={MAIN_CONTENT_ID}
						className="mx-auto flex w-full max-w-page flex-1 flex-col bg-background px-4 transition-colors duration-200"
					>
						{/* After a navigation: back to the top, then focus on the new
					    page's heading */}
						<ScrollToTop />
						<RouteFocus />
						{/* "Aussi en français": the page in the visitor's own language,
					    when its address has another (plan 4.6, CK) */}
						<LanguageSuggestion visitorLanguage={VISITOR_LANGUAGE} />
						{/* Outside Suspense, so it also catches a page file that fails to
					    load: a tab left open across a deploy asks for files that are
					    gone. */}
						<RouteErrorBoundary resetKey={location.key}>
							<Suspense fallback={<LoadingOverlay loading />}>
								<Routes>
									{/* The pages meant for search, in every language: `/` and
								    `/browse/` in English, `/fr/` and `/fr/browse/` in French
								    (plan 4.6, CK; D21) */}
									{localizedRoutes(PAGE_ROUTES.HOME, <HomePage />)}
									{localizedRoutes(PAGE_ROUTES.BROWSE, <BrowsePage />)}
									{/* signed-in visitors only */}
									<Route
										path={PAGE_ROUTES.ACCOUNT}
										element={
											<RequireAuth>
												<AccountPage />
											</RequireAuth>
										}
									/>
									<Route
										path={PAGE_ROUTES.STATS}
										element={
											<RequireAuth>
												<StatsPage />
											</RequireAuth>
										}
									/>
									<Route path={PAGE_ROUTES.LOGIN} element={<LoginPage />} />
									<Route
										path={PAGE_ROUTES.REGISTER}
										element={<RegisterPage />}
									/>
									<Route
										path={PAGE_ROUTES.GOOGLE_CALLBACK}
										element={<GoogleCallbackPage />}
									/>
									<Route
										path={PAGE_ROUTES.VERIFY_EMAIL}
										element={<EmailVerificationPage />}
									/>
									<Route
										path={PAGE_ROUTES.RESET_PASSWORD}
										element={<ResetPasswordPage />}
									/>
									<Route
										path={ROUTE_PATTERNS.NEW_PASSWORD}
										element={<NewPasswordPage />}
									/>
									<Route
										path={PAGE_ROUTES.PRIVACY}
										element={<PrivacyPolicyPage />}
									/>
									{/* Every other address */}
									<Route path="*" element={<NotFoundPage />} />
								</Routes>
							</Suspense>
						</RouteErrorBoundary>
					</main>
					<Footer />
				</div>
			</PageBarProvider>
		</RouteErrorBoundary>
	);
}
