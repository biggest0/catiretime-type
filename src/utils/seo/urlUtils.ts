import { SITE_URL } from '@/config/config';
import { languageFromAddress, localePath } from '@/i18n/languageAddress';
import { DEFAULT_LANGUAGE, LANGUAGES } from '@/i18n/languages';

/**
 * Normalises a router pathname to the canonical form every Çatire app uses:
 * a leading slash, exactly one trailing slash, and no query string or hash.
 * Canonical tags (and a sitemap, if the app gets one) all use this form, so
 * they never disagree about which address is the real one.
 *
 * @param pathname - The path, e.g. `/about`, `/about/` or `/search?q=cats`.
 * @returns The canonical path, e.g. `/about/`; the home page stays `/`.
 */
export function canonicalPath(pathname: string): string {
	const bare = pathname
		.split(/[?#]/)[0]
		.replace(/\/+$/, '')
		.replace(/^\/*/, '/');
	return bare === '/' ? '/' : `${bare}/`;
}

/**
 * The full canonical URL of a route.
 *
 * @param pathname - The path, with or without a trailing slash.
 * @returns `SITE_URL` plus the canonical path, e.g. `<SITE_URL>/about/`.
 */
export function absoluteUrl(pathname: string): string {
	return `${SITE_URL}${canonicalPath(pathname)}`;
}

/**
 * The addresses of a page's versions in every language, for its `hreflang`
 * links (plan 4.6, CK). Google ignores them unless every version lists all
 * of them, itself included; `x-default` is the one for a visitor whose
 * language isn't in the list: the default language's. Read by `PageMeta`
 * and by the build (`languagePages.ts`).
 *
 * @param address - The page's path, e.g. `/fr/`.
 * @returns `[hreflang, absolute URL]` pairs, e.g. `['fr', 'https://…/fr/']`,
 *   one per language in `LANGUAGES`, then `x-default`; none for a page with
 *   one address.
 */
export function languageVersions(address: string): [string, string][] {
	if (!languageFromAddress(address)) return [];

	return [
		...LANGUAGES.map(({ code }): [string, string] => [
			code,
			absoluteUrl(localePath(address, code)),
		]),
		['x-default', absoluteUrl(localePath(address, DEFAULT_LANGUAGE))],
	];
}
