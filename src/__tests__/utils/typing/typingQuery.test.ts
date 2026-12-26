import { describe, expect, it } from 'vitest';

import { TYPING_QUERY } from '@/constants/routes';
import { readTextRequest } from '@/utils/typing/typingQuery';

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
	it('asks for an article by its id', () => {
		expect(requestFor(`?kind=article&id=${ID}`)).toEqual({
			type: 'article',
			id: ID,
		});
	});

	it('reads the parameters by their names in TYPING_QUERY', () => {
		const params = new URLSearchParams({
			[TYPING_QUERY.KIND]: 'article',
			[TYPING_QUERY.ID]: ID,
		});

		expect(readTextRequest(params)).toEqual({ type: 'article', id: ID });
	});

	it.each([
		['a bare address', ''],
		['an id with no kind', `?id=${ID}`],
		['a kind not built yet (Phase 12)', `?kind=quote&id=${ID}`],
		['a kind that is none', `?kind=poem&id=${ID}`],
		['a kind in capitals', `?kind=Article&id=${ID}`],
		['an article with no id (a random one comes with 11g)', '?kind=article'],
		['an article with an empty id', '?kind=article&id='],
	])('gives the sample text for %s (owner, 11d: 4a)', (_label, query) => {
		expect(requestFor(query)).toEqual({ type: 'sample' });
	});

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

			expect(readTextRequest(params)).toEqual({ type: 'notFound' });
		}
	);
});
