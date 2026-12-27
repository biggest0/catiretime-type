import { describe, expect, it } from 'vitest';

import { TYPING_QUERY } from '@/constants/routes';
import {
	articleQuery,
	practiceQuery,
	readTextRequest,
} from '@/utils/typing/typingQuery';

const ID = '0ca44d28-1e3a-494d-bfbb-23948b6d4e96';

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
			id: ID,
			from: 1,
		});
	});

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
			id: ID,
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
		['an article with no id (a random one comes with 11g-2)', '?kind=article'],
		['an article with an empty id', '?kind=article&id='],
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
		['two ids (comes with 11e)', `${ID},${ID}`],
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
		expect(articleQuery(ID)).toBe(`?kind=article&id=${ID}`);
		expect(articleQuery(ID, 1)).toBe(`?kind=article&id=${ID}`);
	});

	it('writes the paragraph to start from after the first', () => {
		expect(articleQuery(ID, 3)).toBe(`?kind=article&id=${ID}&from=3`);
	});

	it('reads back as what it wrote', () => {
		expect(readTextRequest(new URLSearchParams(articleQuery(ID, 2)))).toEqual({
			type: 'article',
			id: ID,
			from: 2,
		});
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
