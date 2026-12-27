/**
 * Çatire Time's article categories (plan 11f; owner: Ca, the same list as
 * Çatire Time's `ARTICLE_ROUTES`, in its order): an article's
 * `mainCategory`, and Browse's category links. Sport and Other have no
 * articles yet (2026-12-26: world 13, business 12, lifestyle 9, technology
 * 8, science 7, politics 4). Each needs its name in `CATEGORY` (both
 * `common.json`), a test checks. No `@/` imports: the e2e specs import it.
 */
export const ARTICLE_CATEGORIES = [
	'world',
	'lifestyle',
	'science',
	'technology',
	'business',
	'sport',
	'politics',
	'other',
] as const;

/** An article category's slug: one of `ARTICLE_CATEGORIES`. */
export type ArticleCategory = (typeof ARTICLE_CATEGORIES)[number];

/**
 * Tells whether a value is one of the categories (from an address, or an
 * article's data).
 *
 * @param value - Anything.
 * @returns `true` for a slug in `ARTICLE_CATEGORIES`, e.g. `'world'`.
 */
export function isArticleCategory(value: unknown): value is ArticleCategory {
	return (ARTICLE_CATEGORIES as readonly unknown[]).includes(value);
}

/**
 * Each category's name in the translations (`CATEGORY`, Çatire's wording):
 * `t(CATEGORY_KEYS.world)` is "World", "Monde". A key that isn't in
 * `en/common.json` is a type error where it's used.
 */
export const CATEGORY_KEYS = {
	world: 'CATEGORY.WORLD',
	lifestyle: 'CATEGORY.LIFESTYLE',
	science: 'CATEGORY.SCIENCE',
	technology: 'CATEGORY.TECHNOLOGY',
	business: 'CATEGORY.BUSINESS',
	sport: 'CATEGORY.SPORT',
	politics: 'CATEGORY.POLITICS',
	other: 'CATEGORY.OTHER',
} as const satisfies Record<ArticleCategory, `CATEGORY.${string}`>;
