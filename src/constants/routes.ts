/**
 * Every URL the app owns, in one place.
 *
 * Grouped by how they're used:
 *
 * - `PAGE_ROUTES` holds paths with no parameters. Safe to use directly in both
 *   `<Route path>` and `<Link to>`.
 * - `ROUTE_PATTERNS` holds paths with parameters, for `<Route path>` only.
 *   Never link to one: `<Link to={ROUTE_PATTERNS.NEW_PASSWORD}>` navigates to
 *   the literal string "/reset-password/:token".
 * - A pattern the app links to gets a `*Path()` builder that fills its
 *   parameters in, so the pattern and its links can't disagree.
 *
 * Adding a route means adding it here first, then wiring it in `App.tsx`. If
 * search engines shouldn't index it, its page passes `noindex` to `PageMeta`;
 * never `public/robots.txt`, which would stop crawlers reading that tag
 * (plan 4.6, CJ). If it should be found in every language, add it to
 * `LOCALIZED_PAGES` as well.
 *
 * No `@/` imports in this file: the e2e specs import it, and their type check
 * can't resolve the alias.
 */

/** Paths with no parameters. Usable as-is in `<Route path>` and `<Link to>`. */
export const PAGE_ROUTES = {
	HOME: '/',
	ACCOUNT: '/account',
	LOGIN: '/login',
	REGISTER: '/register',
	RESET_PASSWORD: '/reset-password',
	// The backend's verification email and its Google sign-in redirect link to
	// these two paths, so renaming one breaks that flow.
	VERIFY_EMAIL: '/account/verification',
	GOOGLE_CALLBACK: '/auth/google/callback',
	// The footer links here.
	PRIVACY: '/privacy',
	// The catalogue: every text, a section per kind (plan D21)
	BROWSE: '/browse',
	// Signed-in visitors only (RequireAuth); kept out of search by its noindex
	STATS: '/stats',
} as const;

/**
 * The pages with an address in every language: the default language's is
 * the page's own path (`/`), every other language's puts its code in front
 * (`/fr/`). These are the pages meant for search: Google finds a language
 * only by its own address (plan 4.6, CK). Every other page has one address
 * and shows the visitor's language. `src/i18n/languageAddress.ts` reads it.
 */
export const LOCALIZED_PAGES = [PAGE_ROUTES.HOME, PAGE_ROUTES.BROWSE] as const;

/**
 * The kinds of text the app runs, as the typing page's address will name
 * them (`/?kind=quote`, plan D21). Browse has a section for each.
 */
export const TEXT_KINDS = ['article', 'passage', 'quote', 'drill'] as const;

/** A kind of text to type: one of `TEXT_KINDS`. */
export type TextKind = (typeof TEXT_KINDS)[number];

/** Paths with parameters, for `<Route path>` only. */
export const ROUTE_PATTERNS = {
	// The backend's password-reset email links here: don't rename.
	NEW_PASSWORD: '/reset-password/:token',
} as const;
