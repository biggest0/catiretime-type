import {
	type ArticleCategory,
	isArticleCategory,
} from '@/constants/articleCategories';
import { BROWSE_QUERY } from '@/constants/routes';
import { readQueryNumber } from '@/utils/queryNumber';

/** How many articles a page of Browse's list shows (owner, 11f: 2a). */
export const BROWSE_PAGE_SIZE = 10;

/** What Browse's address asks to list (plan 11f; owner: 1a). */
export interface BrowseQuery {
	/** The articles' category, or `null` for all of them. */
	category: ArticleCategory | null;
	/** The page of the list, from 1. */
	page: number;
}

/**
 * Reads what Browse's query asks to list. A category that isn't one gives
 * all of them; a page that isn't one, the first.
 *
 * @param params - The address's query (`useSearchParams()`).
 * @returns E.g. `{ category: 'world', page: 2 }`.
 */
export function readBrowseQuery(params: URLSearchParams): BrowseQuery {
	const category = params.get(BROWSE_QUERY.CATEGORY);
	return {
		category: isArticleCategory(category) ? category : null,
		page: readQueryNumber(params.get(BROWSE_QUERY.PAGE)),
	};
}

/**
 * Browse's query for a category and a page, as `readBrowseQuery` reads it
 * back: nothing for all categories, nor for the first page.
 *
 * @param query - The category and the page.
 * @returns The query, e.g. `'?category=world&page=2'`, or `''`.
 */
export function browseQuery({ category, page }: BrowseQuery): string {
	const params = new URLSearchParams();
	if (category) params.set(BROWSE_QUERY.CATEGORY, category);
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
