import { SEARCH_INDEXING } from '@/constants/site';

/** A page search engines may list: indexed, links followed, large previews. */
export const ROBOTS_INDEX = 'index, follow, max-image-preview:large';

/** A page kept out of search results; its links are still followed. */
export const ROBOTS_NOINDEX = 'noindex, follow';

/**
 * The robots directive a page carries. The one rule for it, so the built
 * HTML (`languagePages`, what a crawler reads before any JavaScript) and the
 * running app (`PageMeta`) always say the same.
 *
 * @param noindex - The page is kept out of search for its own reasons
 *   (account and sign-in pages, not found).
 * @param indexing - Whether the site is open to search engines at all:
 *   `SEARCH_INDEXING`; a test passes the other value.
 * @returns `ROBOTS_INDEX` only when the site is open and the page isn't
 *   kept out; `ROBOTS_NOINDEX` otherwise.
 */
export function robotsDirective(
	noindex: boolean,
	indexing: boolean = SEARCH_INDEXING
): string {
	return indexing && !noindex ? ROBOTS_INDEX : ROBOTS_NOINDEX;
}
