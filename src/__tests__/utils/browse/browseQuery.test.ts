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

/** What a bare address asks for: News, every category, its first page. */
const NEWS = {
	section: 'news',
	category: null,
	author: null,
	tag: null,
	work: null,
	page: 1,
} as const;

/** A work's id, as the backend gives them all (a lowercase UUID). */
const WORK = 'f1e2d3c4-b5a6-4978-8a6b-5c4d3e2f1a0b';

describe('readBrowseQuery', () => {
	it('gives every category, from the first page, on a bare address', () => {
		expect(read('')).toEqual(NEWS);
	});

	it('reads the category and the page (owner, 11f: 1a)', () => {
		expect(read('?category=world&page=2')).toEqual({
			...NEWS,
			category: 'world',
			page: 2,
		});
	});

	it('reads them by their names in BROWSE_QUERY', () => {
		const params = new URLSearchParams({
			[BROWSE_QUERY.CATEGORY]: 'science',
			[BROWSE_QUERY.PAGE]: '3',
		});

		expect(readBrowseQuery(params)).toEqual({
			...NEWS,
			category: 'science',
			page: 3,
		});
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

	it('reads the section by its name, News for none or one that is none (plan 12.5i: 1a)', () => {
		expect(read('?section=quotes').section).toBe('quotes');
		for (const section of ['', 'Quotes', 'quote', 'cats']) {
			expect(read(`?section=${section}`).section).toBe('news');
		}
	});

	it("reads the quotes' author and tag, tidied, and no category for them (owner, 12.5i: 2a)", () => {
		expect(
			read('?section=quotes&author=Mara%20%20Quill&tag=time&category=world')
		).toEqual({
			section: 'quotes',
			category: null,
			author: 'Mara Quill',
			tag: 'time',
			work: null,
			page: 1,
		});
		expect(read('?section=quotes&author=%20&tag=').author).toBeNull();
	});

	it('reads no author or tag for News', () => {
		expect(read('?author=Mara%20Quill&tag=time')).toEqual(NEWS);
	});

	it('reads Drills by its name, its page, and no work (plan 12.5i-3)', () => {
		expect(read('?section=drills&page=2')).toEqual({
			...NEWS,
			section: 'drills',
			page: 2,
		});
		expect(read(`?section=drills&work=${WORK}`).work).toBeNull();
	});

	it('reads Prose and Poems by their names, and a work for them only, by its id (plan 12.5i-2: 1a)', () => {
		expect(read(`?section=prose&work=${WORK}&page=2`)).toEqual({
			...NEWS,
			section: 'prose',
			work: WORK,
			page: 2,
		});
		expect(read(`?section=poems&work=${WORK}`).work).toBe(WORK);
		// an id of another shape is none (K92), and no other section has one
		for (const query of [
			'?section=poems&work=cats',
			`?section=poems&work=${WORK.toUpperCase()}`,
			`?section=quotes&work=${WORK}`,
			`?work=${WORK}`,
		]) {
			expect(read(query).work).toBeNull();
		}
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
		const query = { ...NEWS, category: 'business', page: 4 } as const;

		expect(read(browseQuery(query))).toEqual(query);
	});

	it("writes a section's name first, never News's, then the quotes' author and tag (plan 12.5i)", () => {
		expect(browseQuery({ section: 'news', page: 1 })).toBe('');
		expect(browseQuery({ section: 'quotes', page: 1 })).toBe('?section=quotes');
		const query = {
			section: 'quotes',
			category: null,
			author: 'Mara Quill',
			tag: 'time',
			work: null,
			page: 2,
		} as const;
		expect(browseQuery(query)).toBe(
			'?section=quotes&author=Mara+Quill&tag=time&page=2'
		);
		expect(read(browseQuery(query))).toEqual(query);
	});

	it("writes Drills' name and its page (plan 12.5i-3)", () => {
		expect(browseQuery({ section: 'drills', page: 2 })).toBe(
			'?section=drills&page=2'
		);
	});

	it('writes a work after the section, the page last (plan 12.5i-2)', () => {
		expect(browseQuery({ section: 'poems', work: WORK, page: 2 })).toBe(
			`?section=poems&work=${WORK}&page=2`
		);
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
