import { describe, expect, it } from 'vitest';

import { BROWSE_QUERY } from '@/constants/routes';
import {
	BROWSE_PAGE_SIZE,
	browseQuery,
	pageCount,
	readBrowseQuery,
} from '@/utils/browse/browseQuery';

/**
 * What Browse's address asks for.
 *
 * @param query - The address's query, e.g. `'?category=world'`.
 * @returns What `readBrowseQuery` makes of it.
 */
const read = (query: string) => readBrowseQuery(new URLSearchParams(query));

describe('readBrowseQuery', () => {
	it('gives every category, from the first page, on a bare address', () => {
		expect(read('')).toEqual({ category: null, page: 1 });
	});

	it('reads the category and the page (owner, 11f: 1a)', () => {
		expect(read('?category=world&page=2')).toEqual({
			category: 'world',
			page: 2,
		});
	});

	it('reads them by their names in BROWSE_QUERY', () => {
		const params = new URLSearchParams({
			[BROWSE_QUERY.CATEGORY]: 'science',
			[BROWSE_QUERY.PAGE]: '3',
		});

		expect(readBrowseQuery(params)).toEqual({ category: 'science', page: 3 });
	});

	it.each(['cats', 'World', 'all', ''])(
		'gives every category for %j, which is none of them',
		(category) => {
			expect(read(`?category=${category}`).category).toBeNull();
		}
	);

	it.each(['0', 'two', '1.5'])('gives the first page for %j', (page) => {
		expect(read(`?page=${page}`).page).toBe(1);
	});
});

describe('browseQuery', () => {
	it('writes nothing for every category on the first page', () => {
		expect(browseQuery({ category: null, page: 1 })).toBe('');
	});

	it('writes the category, and the page after the first', () => {
		expect(browseQuery({ category: 'world', page: 1 })).toBe('?category=world');
		expect(browseQuery({ category: 'world', page: 2 })).toBe(
			'?category=world&page=2'
		);
		expect(browseQuery({ category: null, page: 3 })).toBe('?page=3');
	});

	it('reads back as what it wrote', () => {
		const query = { category: 'business', page: 4 } as const;

		expect(read(browseQuery(query))).toEqual(query);
	});
});

describe('pageCount', () => {
	it.each([
		[53, 6],
		[50, 5],
		[1, 1],
		[0, 1],
	])('makes %i articles into %i pages of 10', (count, pages) => {
		expect(pageCount(count, BROWSE_PAGE_SIZE)).toBe(pages);
	});

	it('shows 10 articles a page (owner, 11f: 2a)', () => {
		expect(BROWSE_PAGE_SIZE).toBe(10);
	});
});
