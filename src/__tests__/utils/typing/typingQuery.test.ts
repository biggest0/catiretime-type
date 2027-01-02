import { describe, expect, it } from 'vitest';

import { TYPING_QUERY } from '@/constants/routes';
import {
	articleQuery,
	cleanSearch,
	DRILL_CHUNKS,
	DRILL_SECONDS,
	drillQuery,
	isArticleId,
	MAX_SEED,
	passageQuery,
	pickSeed,
	practiceQuery,
	quoteQuery,
	readDrillRequest,
	readSearch,
	readTextRequest,
	SEARCH_MAX_LENGTH,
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
		['a kind that is none', `?kind=novel&id=${ID}`],
		['a kind in capitals', `?kind=Article&id=${ID}`],
	])(
		'asks for a Practice text to pick for %s (owner, 11d: 4a; 11g)',
		(_label, query) => {
			expect(requestFor(query)).toEqual({ type: 'practice', id: null });
		}
	);

	it('asks for a drill lesson, as written or a random test; none for one to choose (plan 12.5e)', () => {
		expect(requestFor('?kind=drill&id=7')).toEqual({
			type: 'drill',
			id: '7',
			test: null,
		});
		expect(requestFor(`?kind=drill&id=${ID}&time=30&seed=482193`)).toEqual({
			type: 'drill',
			id: ID,
			test: { length: { type: 'time', seconds: 30 }, seed: 482193 },
		});
		expect(requestFor('?kind=drill')).toEqual({
			type: 'drill',
			id: null,
			test: null,
		});
		expect(requestFor('?kind=drill&id=07')).toEqual({
			type: 'notFound',
			kind: 'drill',
		});
	});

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

describe('a Practice test in the address (owner, 12.13e: Words and Seconds)', () => {
	it.each([
		['?kind=practice&id=7&words=25', 7, { type: 'words', count: 25 }],
		['?kind=practice&id=7&time=60', 7, { type: 'time', seconds: 60 }],
		// New Text's and Next's address: a text to pick, the length kept
		['?kind=practice&words=100', null, { type: 'words', count: 100 }],
		// time before words, as a drill's (the page never writes both)
		['?kind=practice&id=7&time=15&words=10', 7, { type: 'time', seconds: 15 }],
		// a length not offered: its kind's default, as a drill's
		['?kind=practice&id=7&words=33', 7, { type: 'words', count: 25 }],
		['?kind=practice&id=7&time=45', 7, { type: 'time', seconds: 30 }],
	])('reads %s', (query, id, length) => {
		expect(requestFor(query)).toEqual({ type: 'practice', id, length });
	});

	it('reads no length for the whole text, and none on another kind', () => {
		expect(requestFor('?kind=practice&id=7')).toEqual({
			type: 'practice',
			id: 7,
		});
		expect(requestFor('?words=25')).toEqual({ type: 'practice', id: null });
	});

	it('writes the length after the number, the search last, and reads it back', () => {
		const words = { type: 'words', count: 25 } as const;
		const time = { type: 'time', seconds: 30 } as const;

		expect(practiceQuery(7, null, words)).toBe('?kind=practice&id=7&words=25');
		expect(practiceQuery(undefined, 'cat', time)).toBe(
			'?kind=practice&time=30&q=cat'
		);
		for (const length of [words, time]) {
			expect(requestFor(practiceQuery(7, null, length))).toEqual({
				type: 'practice',
				id: 7,
				length,
			});
		}
	});
});

describe('the search in the address (plan 11g-3b)', () => {
	it('reads the search, its spaces tidied', () => {
		expect(readSearch(new URLSearchParams('?kind=article&q=cat'))).toBe('cat');
		expect(readSearch(new URLSearchParams({ q: '  cat \t food  ' }))).toBe(
			'cat food'
		);
	});

	it.each([
		['no search', '?kind=article'],
		['an empty one', '?kind=article&q='],
		['only spaces', '?kind=article&q=+++'],
	])('reads no search for %s', (_label, query) => {
		expect(readSearch(new URLSearchParams(query))).toBeNull();
	});

	it(`keeps the first ${SEARCH_MAX_LENGTH} characters, as the backend does (handoff §19)`, () => {
		const long = 'a'.repeat(SEARCH_MAX_LENGTH + 20);

		expect(readSearch(new URLSearchParams({ q: long }))).toBe(
			'a'.repeat(SEARCH_MAX_LENGTH)
		);
		expect(cleanSearch(long)).toHaveLength(SEARCH_MAX_LENGTH);
	});

	it('writes the search last in an article’s query, and reads it back', () => {
		const query = articleQuery([ID, SECOND], 2, 'cat food');

		expect(query).toBe(`?kind=article&id=${ID},${SECOND}&from=2&q=cat+food`);
		expect(readSearch(new URLSearchParams(query))).toBe('cat food');
		expect(articleQuery([], 1, 'C++')).toBe('?kind=article&q=C%2B%2B');
	});

	it('writes the search in a Practice text’s query, with its number or none', () => {
		expect(practiceQuery(7, 'cat')).toBe('?kind=practice&id=7&q=cat');
		expect(practiceQuery(undefined, 'cat')).toBe('?kind=practice&q=cat');
		expect(practiceQuery(7, null)).toBe('?kind=practice&id=7');
	});

	it('keeps the request as it was: the search is read on its own', () => {
		expect(
			readTextRequest(new URLSearchParams('?kind=practice&id=7&q=cat'))
		).toEqual({ type: 'practice', id: 7 });
	});
});

/**
 * What a drill's address asks for.
 *
 * @param query - The address's query, e.g. `'?kind=drill&id=7&time=30'`.
 * @returns What `readDrillRequest` makes of it.
 */
const drillFor = (query: string) =>
	readDrillRequest(new URLSearchParams(query));

/** A timed random test of 30 seconds, seed 482193: the default's length. */
const THIRTY = {
	length: { type: 'time', seconds: 30 },
	seed: 482193,
} as const;

describe('readDrillRequest (plan 12.4c)', () => {
	it('reads a built-in lesson by its number, as written with no length', () => {
		expect(drillFor('?kind=drill&id=7')).toEqual({
			type: 'drill',
			id: '7',
			test: null,
		});
	});

	it('reads a backend lesson by its UUID, and none as one to choose', () => {
		expect(drillFor(`?kind=drill&id=${ID}`)).toEqual({
			type: 'drill',
			id: ID,
			test: null,
		});
		for (const query of ['?kind=drill', '?kind=drill&id=']) {
			expect(drillFor(query)).toEqual({ type: 'drill', id: null, test: null });
		}
	});

	it('says not found for an id no lesson can have, asking nothing (K92)', () => {
		for (const id of ['0', '07', '1000', 'abc', ID.toUpperCase(), '../x']) {
			expect({ id, request: drillFor(`?kind=drill&id=${id}`) }).toEqual({
				id,
				request: { type: 'notFound', kind: 'drill' },
			});
		}
	});

	it('reads a length as a random test, timed or so many chunks (owner, 12.4c: 1a)', () => {
		expect(drillFor('?kind=drill&id=7&time=30&seed=482193')).toEqual({
			type: 'drill',
			id: '7',
			test: THIRTY,
		});
		expect(drillFor('?kind=drill&id=7&chunks=25&seed=5')).toEqual({
			type: 'drill',
			id: '7',
			test: { length: { type: 'chunks', count: 25 }, seed: 5 },
		});
	});

	it('reads every length offered as itself (2a: 15 to 120 seconds, 10 to 100 chunks)', () => {
		for (const seconds of DRILL_SECONDS) {
			expect(drillFor(`?kind=drill&id=7&time=${seconds}&seed=1`)).toEqual({
				type: 'drill',
				id: '7',
				test: { length: { type: 'time', seconds }, seed: 1 },
			});
		}
		for (const count of DRILL_CHUNKS) {
			expect(drillFor(`?kind=drill&id=7&chunks=${count}&seed=1`)).toEqual({
				type: 'drill',
				id: '7',
				test: { length: { type: 'chunks', count }, seed: 1 },
			});
		}
	});

	it('reads a length not offered as its kind’s default: 30 seconds (3a), 25 chunks', () => {
		for (const time of ['45', '', 'abc', '30.5', '030']) {
			expect(drillFor(`?kind=drill&id=7&time=${time}&seed=1`)).toEqual({
				type: 'drill',
				id: '7',
				test: { length: { type: 'time', seconds: 30 }, seed: 1 },
			});
		}
		for (const chunks of ['33', '-5', '', '1e2']) {
			expect(drillFor(`?kind=drill&id=7&chunks=${chunks}&seed=1`)).toEqual({
				type: 'drill',
				id: '7',
				test: { length: { type: 'chunks', count: 25 }, seed: 1 },
			});
		}
	});

	it('takes the time when an address has both (the page never writes both)', () => {
		expect(drillFor('?kind=drill&id=7&chunks=50&time=30&seed=482193')).toEqual({
			type: 'drill',
			id: '7',
			test: THIRTY,
		});
	});

	it('reads a seed of 1 to 999999 (4a); anything else as none, to pick', () => {
		expect(drillFor(`?kind=drill&id=7&time=30&seed=${MAX_SEED}`)).toEqual({
			type: 'drill',
			id: '7',
			test: { length: THIRTY.length, seed: MAX_SEED },
		});
		for (const seed of ['0', '1000000', '012', 'abc', '1.5', '-3', ' 5', '']) {
			expect(drillFor(`?kind=drill&id=7&time=30&seed=${seed}`)).toEqual({
				type: 'drill',
				id: '7',
				test: { length: THIRTY.length, seed: null },
			});
		}
		expect(drillFor('?kind=drill&id=7&time=30')).toEqual({
			type: 'drill',
			id: '7',
			test: { length: THIRTY.length, seed: null },
		});
	});

	it('keeps a lesson as written with a seed but no length', () => {
		expect(drillFor('?kind=drill&id=7&seed=482193')).toEqual({
			type: 'drill',
			id: '7',
			test: null,
		});
	});

	it('reads the parameters by their names in TYPING_QUERY', () => {
		const params = new URLSearchParams({
			[TYPING_QUERY.KIND]: 'drill',
			[TYPING_QUERY.ID]: '7',
			[TYPING_QUERY.CHUNKS]: '10',
			[TYPING_QUERY.SEED]: '9',
		});

		expect(readDrillRequest(params)).toEqual({
			type: 'drill',
			id: '7',
			test: { length: { type: 'chunks', count: 10 }, seed: 9 },
		});
	});
});

describe('drillQuery (plan 12.4c)', () => {
	it('writes a lesson as written, a random test, and one to choose', () => {
		expect(drillQuery('7')).toBe('?kind=drill&id=7');
		expect(drillQuery('7', THIRTY)).toBe(
			'?kind=drill&id=7&time=30&seed=482193'
		);
		expect(
			drillQuery(ID, { length: { type: 'chunks', count: 50 }, seed: 12 })
		).toBe(`?kind=drill&id=${ID}&chunks=50&seed=12`);
		expect(drillQuery(null)).toBe('?kind=drill');
	});

	it('leaves the seed out when there is none yet, for the page to pick', () => {
		expect(drillQuery('7', { length: THIRTY.length, seed: null })).toBe(
			'?kind=drill&id=7&time=30'
		);
	});

	it('writes what readDrillRequest reads back', () => {
		const tests = [
			null,
			THIRTY,
			{ length: { type: 'chunks', count: 100 }, seed: 1 },
			{ length: { type: 'time', seconds: 120 }, seed: null },
		] as const;
		for (const test of tests) {
			for (const id of ['7', ID, null]) {
				expect(drillFor(drillQuery(id, test))).toEqual({
					type: 'drill',
					id,
					test,
				});
			}
		}
	});
});

describe('pickSeed (plan 12.4c: 4a)', () => {
	it('picks a whole seed from 1 to 999999', () => {
		expect(pickSeed(() => 0)).toBe(1);
		expect(pickSeed(() => 0.9999999999)).toBe(MAX_SEED);
		expect(pickSeed(() => 0.5)).toBe(500_000);
	});

	it('picks a seed the address reads back', () => {
		for (let n = 0; n < 50; n += 1) {
			const seed = pickSeed();
			const test = { length: THIRTY.length, seed };

			expect(drillFor(drillQuery('7', test))).toEqual({
				type: 'drill',
				id: '7',
				test,
			});
		}
	});
});

describe('a quote in the address (plan 12.5b)', () => {
	it('reads a quote by its id', () => {
		expect(requestFor(`?kind=quote&id=${ID}`)).toEqual({
			type: 'quote',
			id: ID,
		});
	});

	it('reads none named as a random one to write in', () => {
		for (const query of ['?kind=quote', '?kind=quote&id=']) {
			expect(requestFor(query)).toEqual({ type: 'quote', id: null });
		}
	});

	it('says not found for an id no quote can have, asking nothing (K92)', () => {
		for (const id of ['7', ID.toUpperCase(), '../x', `${ID},${SECOND}`]) {
			expect({ id, request: requestFor(`?kind=quote&id=${id}`) }).toEqual({
				id,
				request: { type: 'notFound', kind: 'quote' },
			});
		}
	});

	it("writes a quote's query, and one to pick, the search last, as read back", () => {
		expect(quoteQuery(ID)).toBe(`?kind=quote&id=${ID}`);
		expect(quoteQuery()).toBe('?kind=quote');
		expect(quoteQuery(ID, 'cat')).toBe(`?kind=quote&id=${ID}&q=cat`);
		expect(quoteQuery(undefined, 'cat')).toBe('?kind=quote&q=cat');

		const params = new URLSearchParams(quoteQuery(ID, 'cat'));
		expect(readTextRequest(params)).toEqual({ type: 'quote', id: ID });
		expect(readSearch(params)).toBe('cat');
	});
});

describe('a passage in the address: Prose and Poems (plan 12.5c)', () => {
	it('reads a passage by its id, under its kind', () => {
		for (const kind of ['prose', 'poem'] as const) {
			expect(requestFor(`?kind=${kind}&id=${ID}`)).toEqual({
				type: kind,
				id: ID,
			});
		}
	});

	it('reads none named as a random one to write in', () => {
		for (const query of ['?kind=prose', '?kind=poem&id=']) {
			expect(requestFor(query)).toEqual({
				type: query.includes('poem') ? 'poem' : 'prose',
				id: null,
			});
		}
	});

	it('says not found for an id no passage can have, in its kind (K92)', () => {
		for (const id of ['7', ID.toUpperCase(), '../x', `${ID},${SECOND}`]) {
			expect({ id, request: requestFor(`?kind=poem&id=${id}`) }).toEqual({
				id,
				request: { type: 'notFound', kind: 'poem' },
			});
		}
		expect(requestFor('?kind=prose&id=7')).toEqual({
			type: 'notFound',
			kind: 'prose',
		});
	});

	it("writes a passage's query, and one to pick, the search last, as read back", () => {
		expect(passageQuery('poem', ID)).toBe(`?kind=poem&id=${ID}`);
		expect(passageQuery('prose')).toBe('?kind=prose');
		expect(passageQuery('prose', ID, 'cat')).toBe(`?kind=prose&id=${ID}&q=cat`);
		expect(passageQuery('poem', undefined, 'cat')).toBe('?kind=poem&q=cat');

		const params = new URLSearchParams(passageQuery('poem', ID, 'cat'));
		expect(readTextRequest(params)).toEqual({ type: 'poem', id: ID });
		expect(readSearch(params)).toBe('cat');
	});
});
