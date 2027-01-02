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
 * The kinds of text the app runs, as the typing page's address names them
 * (`/?kind=practice`, plan D21): `practice`, the texts built into the app
 * (plan 11g), then those the backend serves. The library's passages are
 * two kinds, named by their work's form (plan 12.5c; owner: "prose and
 * poem are very different in terms of category"): `prose`, `poem`. Browse
 * has a section for each kind with texts there.
 */
export const TEXT_KINDS = [
	'practice',
	'article',
	'quote',
	'prose',
	'poem',
	'drill',
] as const;

/** A kind of text to type: one of `TEXT_KINDS`. */
export type TextKind = (typeof TEXT_KINDS)[number];

/**
 * The typing page's query parameters, by name (plan D21, 11d, 11g):
 * `/?kind=article&id=0ca44d28-…,7d1e…&from=2&q=cat`, `/?kind=practice&id=7`,
 * `/?kind=drill&id=7&time=30&seed=482193` (12.4c).
 * `src/utils/typing/typingQuery.ts` reads and writes them.
 */
export const TYPING_QUERY = {
	/** The kind of text, one of `TEXT_KINDS`. */
	KIND: 'kind',
	/**
	 * The text's id in its kind: a Practice text's number, or a run's
	 * articles, separated by commas (11g-2).
	 */
	ID: 'id',
	/**
	 * The paragraph a run starts from in its first article, from 1 (plan
	 * 11e; owner: 4a).
	 */
	FROM: 'from',
	/** The search, on whatever kind is shown (plan 11g-3b; D21). */
	SEARCH: 'q',
	/**
	 * A drill's random test, timed: its seconds (plan 12.4c). It or `chunks`
	 * makes a random test; with neither, the lesson is typed as written. A
	 * Practice test's too (12.13e), with `words`.
	 */
	TIME: 'time',
	/** A drill's random test of so many chunks (owner, 12.4c: "chunks"). */
	CHUNKS: 'chunks',
	/**
	 * A Practice test of so many words (owner, 12.13e: "if user selects lets
	 * say 25 words we only show the first 25 words"); with neither it nor
	 * `time`, the whole text.
	 */
	WORDS: 'words',
	/** The random test's seed: the same seed, the same test (plan 12.4c). */
	SEED: 'seed',
} as const;

/**
 * Browse's query parameters, by name (plan 11f; owner: 1a, in the address,
 * so a reload, Back and a shared link keep them):
 * `/browse/?category=world&page=2`. `src/utils/browse/browseQuery.ts`
 * reads and writes them.
 */
export const BROWSE_QUERY = {
	/** The section shown (plan 12.5i): News when none. */
	SECTION: 'section',
	/** The articles' category, one of `ARTICLE_CATEGORIES`; all when none. */
	CATEGORY: 'category',
	/** The quotes' author (12.5i): every author's when none. */
	AUTHOR: 'author',
	/** The quotes' tag (12.5i): every tag's when none. */
	TAG: 'tag',
	/** Prose's or Poems' work (12.5i-2): its passages; the works when none. */
	WORK: 'work',
	/** The page of the list, from 1. */
	PAGE: 'page',
} as const;

/** Paths with parameters, for `<Route path>` only. */
export const ROUTE_PATTERNS = {
	// The backend's password-reset email links here: don't rename.
	NEW_PASSWORD: '/reset-password/:token',
} as const;
