import {
	type ArticleCategory,
	isArticleCategory,
} from '@/constants/articleCategories';
import { BROWSE_QUERY } from '@/constants/routes';
import { readQueryNumber } from '@/utils/queryNumber';
import { cleanSearch, isArticleId } from '@/utils/typing/typingQuery';

/** How many articles a page of Browse's list shows (owner, 11f: 2a). */
export const BROWSE_PAGE_SIZE = 10;

/**
 * Browse's sections, in the navigator's order (plan 12.5i; owner: 1a, one
 * shown at a time, its name in the address): News first, the one shown
 * when the address names none. Prose and Poems joined in 12.5i-2, Drills
 * in 12.5i-3.
 */
export const BROWSE_SECTIONS = [
	'news',
	'quotes',
	'prose',
	'poems',
	'drills',
] as const;

/** One of Browse's sections, by its name in the address. */
export type BrowseSectionName = (typeof BROWSE_SECTIONS)[number];

/**
 * Whether an address's value is one of Browse's sections, by its name.
 *
 * @param value - The address's `section`.
 * @returns `true` for e.g. `'quotes'`.
 */
function isBrowseSection(value: string | null): value is BrowseSectionName {
	return BROWSE_SECTIONS.some((section) => section === value);
}

/** What Browse's address asks to list (plan 11f; owner: 1a; 12.5i). */
export interface BrowseQuery {
	/** The section shown (12.5i): News when the address names none. */
	section: BrowseSectionName;
	/** News's category, or `null` for all of them. */
	category: ArticleCategory | null;
	/** The quotes' author (12.5i: 2a), or `null` for every one's. */
	author: string | null;
	/** The quotes' tag (12.5i: 2a), or `null` for every one's. */
	tag: string | null;
	/**
	 * Prose's or Poems' work whose passages are shown (12.5i-2: 1a), by its
	 * id, or `null` for the works.
	 */
	work: string | null;
	/** The page of the list, from 1. */
	page: number;
}

/**
 * Reads what Browse's query asks to list: the section (News for none, or
 * one that is none), its filters, the page. A category is News's only and
 * an author or a tag the quotes' (each tidied as a search is: `cleanSearch`;
 * an empty one is none), a work Prose's or Poems' (by its id: a lowercase
 * UUID, every backend id's shape; another is none, so no request is built
 * from it, K92). A category that isn't one gives all of them; a page that
 * isn't one, the first.
 *
 * @param params - The address's query (`useSearchParams()`).
 * @returns E.g. `{ section: 'news', category: 'world', author: null, tag:
 *   null, page: 2 }`.
 */
export function readBrowseQuery(params: URLSearchParams): BrowseQuery {
	const named = params.get(BROWSE_QUERY.SECTION);
	const section = isBrowseSection(named) ? named : 'news';
	const category = params.get(BROWSE_QUERY.CATEGORY);
	const quotes = section === 'quotes';
	const library = section === 'prose' || section === 'poems';
	const work = params.get(BROWSE_QUERY.WORK);
	return {
		section,
		category:
			section === 'news' && isArticleCategory(category) ? category : null,
		author: quotes ? cleanSearch(params.get(BROWSE_QUERY.AUTHOR) ?? '') : null,
		tag: quotes ? cleanSearch(params.get(BROWSE_QUERY.TAG) ?? '') : null,
		work: library && work !== null && isArticleId(work) ? work : null,
		page: readQueryNumber(params.get(BROWSE_QUERY.PAGE)),
	};
}

/**
 * Browse's query, as `readBrowseQuery` reads it back: the section first
 * (none for News), its filters, then the page (none for the first). What
 * isn't given is the default: News, no filter, the first page.
 *
 * @param query - The section, its filters and the page.
 * @returns The query, e.g. `'?section=quotes&author=Mara+Quill&page=2'`,
 *   `'?section=poems&work=d0e1…'`,
 *   `'?category=world'`, or `''`.
 */
export function browseQuery({
	section = 'news',
	category = null,
	author = null,
	tag = null,
	work = null,
	page = 1,
}: Partial<BrowseQuery>): string {
	const params = new URLSearchParams();
	if (section !== 'news') params.set(BROWSE_QUERY.SECTION, section);
	if (category) params.set(BROWSE_QUERY.CATEGORY, category);
	if (author) params.set(BROWSE_QUERY.AUTHOR, author);
	if (tag) params.set(BROWSE_QUERY.TAG, tag);
	if (work) params.set(BROWSE_QUERY.WORK, work);
	if (page > 1) params.set(BROWSE_QUERY.PAGE, String(page));
	const query = params.toString();
	return query ? `?${query}` : '';
}

/**
 * How many pages a list takes: one at least, so an empty list has one.
 *
 * @param count - How many items in all (the backend's `count`).
 * @param perPage - How many on a page.
 * @returns E.g. 6 for 53 at 10 a page.
 */
export function pageCount(count: number, perPage: number): number {
	return Math.max(1, Math.ceil(count / perPage));
}
