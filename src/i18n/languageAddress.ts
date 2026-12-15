import { LOCALIZED_PAGES } from '@/constants/routes';
import { DEFAULT_LANGUAGE, LANGUAGES } from '@/i18n/languages';
import type { Language } from '@/i18n/types';

// The pages in LOCALIZED_PAGES have an address per language: the default
// language's is the page's own path (`/`), every other language puts its code
// in front as a folder (`/fr/`). On those pages the address decides the
// language, so each version can be found in search (plan 4.6, CK). Every
// other page has one address and shows the visitor's own language.

/**
 * Whether a path is one of the localized pages, with or without a closing
 * slash.
 *
 * @param path - A page's path, without a language folder.
 * @returns `true` for a page in `LOCALIZED_PAGES`. Example: `/` → `true`,
 * `/login` → `false`.
 */
function isLocalizedPage(path: string): boolean {
	const page = path.length > 1 ? path.replace(/\/$/, '') : path;
	return LOCALIZED_PAGES.some((localized) => localized === page);
}

/**
 * Splits an address into its language folder and the page's own path.
 *
 * @param pathname - An address's path, without query or hash.
 * @returns The language whose folder starts the address (`null` if none) and
 * the rest, always starting with `/`. Example: `/fr/` → `{ folder: 'fr',
 * page: '/' }`; `/login` → `{ folder: null, page: '/login' }`.
 */
function splitFolder(pathname: string): {
	folder: Language | null;
	page: string;
} {
	for (const { code } of LANGUAGES) {
		// the default language has no folder: `/en/` is no page
		if (code === DEFAULT_LANGUAGE) continue;

		const folder = `/${code}`;
		if (pathname === folder || pathname.startsWith(`${folder}/`)) {
			return { folder: code, page: pathname.slice(folder.length) || '/' };
		}
	}
	return { folder: null, page: pathname };
}

/**
 * The language an address shows, when the address decides it.
 *
 * @param pathname - The address's path, without query or hash
 * (`location.pathname`).
 * @returns The language of a localized page's address (`/` → `'en'`,
 * `/fr/` → `'fr'`), or `null` for every other address, whose page shows the
 * visitor's own language (`/login`, `/fr/login`, `/en/`).
 */
export function languageFromAddress(pathname: string): Language | null {
	const { folder, page } = splitFolder(pathname);
	if (!isLocalizedPage(page)) return null;

	return folder ?? DEFAULT_LANGUAGE;
}

/**
 * A page's address in a language: what a link to it, or the language menu,
 * should go to.
 *
 * @param path - A page's path (`PAGE_ROUTES.HOME`) or an address in any
 * language (`/fr/`).
 * @param language - The language wanted.
 * @returns A localized page's address in that language, with its closing
 * slash (`/` and `'fr'` → `/fr/`; `/fr/practice` and `'en'` →
 * `/practice/`); any other path as it was (`/login`).
 */
export function localePath(path: string, language: Language): string {
	const { page } = splitFolder(path);
	if (!isLocalizedPage(page)) return path;

	// the address the host serves: the build writes each version as a
	// folder's index.html, and the host redirects the address without the
	// closing slash to it (`/fr` → `/fr/`, plan 5.5)
	const served = page === '/' ? '/' : `${page.replace(/\/$/, '')}/`;
	return language === DEFAULT_LANGUAGE ? served : `/${language}${served}`;
}
