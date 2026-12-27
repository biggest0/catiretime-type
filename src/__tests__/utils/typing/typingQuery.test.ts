import { describe, expect, it } from 'vitest';

import { TYPING_QUERY } from '@/constants/routes';
import {
	articleQuery,
	isArticleId,
	practiceQuery,
	readTextRequest,
} from '@/utils/typing/typingQuery';

const ID = '0ca44d28-1e3a-494d-bfbb-23948b6d4e96';
const SECOND = '7d1e5f3a-2b4c-4d6e-8f90-a1b2c3d4e5f6';
const THIRD = 'b2c3d4e5-f6a7-4b8c-9d0e-1f2a3b4c5d6e';
const FOURTH = 'c3d4e5f6-a7b8-4c9d-8e0f-2a3b4c5d6e7f';

/**
 * What the typing page's address asks for.
 *
 * @param query - The address's query, e.g. `'?kind=article&id=…'`.
 * @returns What `readTextRequest` makes of it.
 */
const requestFor = (query: string) =>
	readTextRequest(new URLSearchParams(query));

describe('readTextRequest', () => {
	it('asks for an article by its id, from its first paragraph', () => {
		expect(requestFor(`?kind=article&id=${ID}`)).toEqual({
			type: 'article',
			ids: [ID],
			from: 1,
		});
	});

	it('asks for a run of several articles, in their order (plan 11g-2)', () => {
		expect(requestFor(`?kind=article&id=${ID},${SECOND}&from=2`)).toEqual({
			type: 'article',
			ids: [ID, SECOND],
			from: 2,
		});
		// as URLSearchParams writes the comma, too
		expect(requestFor(`?kind=article&id=${ID}%2C${SECOND}`)).toMatchObject({
			ids: [ID, SECOND],
		});
	});

	it.each([
		['no id', '?kind=article'],
		['an empty id', '?kind=article&id='],
		['no id and a from, which then means nothing', '?kind=article&from=2'],
	])(
		'asks for random articles for an article with %s (plan 11g-2)',
		(_label, query) => {
			expect(requestFor(query)).toEqual({ type: 'article', ids: [], from: 1 });
		}
	);

	it('starts from the paragraph the address names (owner, 11e: 4a)', () => {
		expect(requestFor(`?kind=article&id=${ID}&from=2`)).toMatchObject({
			from: 2,
		});
	});

	it.each(['0', '-1', 'two', '1.5', '2x', '', '1000'])(
		'starts from the first paragraph for a from of %j, which is no paragraph',
		(from) => {
			expect(requestFor(`?kind=article&id=${ID}&from=${from}`)).toMatchObject({
				type: 'article',
				from: 1,
			});
		}
	);

	it('reads the parameters by their names in TYPING_QUERY', () => {
		const params = new URLSearchParams({
			[TYPING_QUERY.KIND]: 'article',
			[TYPING_QUERY.ID]: ID,
		});

		expect(readTextRequest(params)).toEqual({
			type: 'article',
			ids: [ID],
			from: 1,
		});
	});

	it('asks for a Practice text by its number (owner, 11g)', () => {
		expect(requestFor('?kind=practice&id=7')).toEqual({
			type: 'practice',
			id: 7,
		});
	});

	it.each([
		['a bare address', ''],
		['Practice with no number', '?kind=practice'],
		['Practice with an empty number', '?kind=practice&id='],
		['an id with no kind', `?id=${ID}`],
		['a kind not built yet (Phase 12)', `?kind=quote&id=${ID}`],
		['a kind that is none', `?kind=poem&id=${ID}`],
		['a kind in capitals', `?kind=Article&id=${ID}`],
	])(
		'asks for a Practice text to pick for %s (owner, 11d: 4a; 11g)',
		(_label, query) => {
			expect(requestFor(query)).toEqual({ type: 'practice', id: null });
		}
	);

	it.each(['0', '07', '-1', 'seven', '1.5', '7x', ' 7', '1000'])(
		'gives "not found" for a Practice number of %j, which is none',
		(id) => {
			const params = new URLSearchParams({ kind: 'practice', id });

			expect(readTextRequest(params)).toEqual({
				type: 'notFound',
				kind: 'practice',
			});
		}
	);

	it.each([
		['a made-up word', 'cats'],
		['a path step', '..'],
		['a way out of the articles (K92)', '../../auth/user/logout?'],
		['an id in capitals', ID.toUpperCase()],
		['an id with a space', ` ${ID}`],
		['an id one character short', ID.slice(1)],
		['the same id twice (the page never writes it)', `${ID},${ID}`],
		['a good id then a bad one', `${ID},cats`],
		['an empty id after a comma', `${ID},`],
		[
			'five ids, one more than a run can take',
			[ID, SECOND, THIRD, FOURTH, '0ca44d28-1e3a-494d-bfbb-23948b6d4e97'].join(
				','
			),
		],
	])(
		'gives "not found", with no request, for %s (owner, 11d: 2a)',
		(_label, id) => {
			const params = new URLSearchParams({ kind: 'article', id });

			expect(readTextRequest(params)).toEqual({
				type: 'notFound',
				kind: 'article',
			});
		}
	);
});

describe('articleQuery', () => {
	it('writes the query for an article from its first paragraph, without a from', () => {
		expect(articleQuery([ID])).toBe(`?kind=article&id=${ID}`);
		expect(articleQuery([ID], 1)).toBe(`?kind=article&id=${ID}`);
	});

	it('writes the paragraph to start from after the first', () => {
		expect(articleQuery([ID], 3)).toBe(`?kind=article&id=${ID}&from=3`);
	});

	it('lists a run of several articles with a plain comma (plan 11g-2)', () => {
		expect(articleQuery([ID, SECOND], 2)).toBe(
			`?kind=article&id=${ID},${SECOND}&from=2`
		);
	});

	it('asks for random articles with none, and no from', () => {
		expect(articleQuery([])).toBe('?kind=article');
		expect(articleQuery([], 2)).toBe('?kind=article');
	});

	it.each([
		[[ID], 2],
		[[ID, SECOND, THIRD], 1],
		[[], 1],
	])('reads back as what it wrote (%j from %i)', (ids, from) => {
		expect(
			readTextRequest(new URLSearchParams(articleQuery(ids, from)))
		).toEqual({ type: 'article', ids, from });
	});
});

describe('isArticleId', () => {
	it('takes a lowercase UUID only', () => {
		expect(isArticleId(ID)).toBe(true);
		expect(isArticleId(ID.toUpperCase())).toBe(false);
		expect(isArticleId('..')).toBe(false);
		expect(isArticleId('')).toBe(false);
	});
});

describe('practiceQuery', () => {
	it('writes the query for a Practice text by its number', () => {
		expect(practiceQuery(7)).toBe('?kind=practice&id=7');
	});

	it('writes the query for one to pick, with no number', () => {
		expect(practiceQuery()).toBe('?kind=practice');
	});

	it.each([[7], [undefined]])('reads back as what it wrote (%s)', (id) => {
		expect(readTextRequest(new URLSearchParams(practiceQuery(id)))).toEqual({
			type: 'practice',
			id: id ?? null,
		});
	});
});
