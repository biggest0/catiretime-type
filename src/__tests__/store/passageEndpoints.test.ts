import { afterEach, describe, expect, it, vi } from 'vitest';

import type {
	PassageDetailDTO,
	PassageInfoDTO,
	WorkDTO,
} from '@/types/passageDto';
import type { PassageDetail, PassageInfo, Work } from '@/types/passageTypes';

const WORKS = '/api/typing/works';
const PASSAGES = '/api/typing/passages';

// A made-up work and original lines (plan §5.4).

const work: WorkDTO = {
	_id: 'w1',
	title: 'Notes from the Third Floor',
	author: 'Mara Quill',
	form: 'prose',
	lang: 'en',
	passage_count: 4,
};

const workRead: Work = {
	id: 'w1',
	title: 'Notes from the Third Floor',
	author: 'Mara Quill',
	form: 'prose',
	lang: 'en',
	passageCount: 4,
};

const info: PassageInfoDTO = {
	_id: 'p1',
	work_id: 'w1',
	work_title: 'Notes from the Third Floor',
	author: 'Mara Quill',
	form: 'prose',
	lang: 'en',
	position: 1,
	excerpt: 'The cat on the third floor keeps its own hours',
	length: 'medium',
};

const infoRead: PassageInfo = {
	id: 'p1',
	workId: 'w1',
	workTitle: 'Notes from the Third Floor',
	author: 'Mara Quill',
	form: 'prose',
	lang: 'en',
	position: 1,
	excerpt: 'The cat on the third floor keeps its own hours',
	lengthBand: 'medium',
};

const { excerpt: _excerpt, ...infoWithoutExcerpt } = info;
void _excerpt;

const detail: PassageDetailDTO = {
	...infoWithoutExcerpt,
	paragraphs: ['The cat on the third floor keeps its own hours.'],
};

const { excerpt: _readExcerpt, ...infoReadWithoutExcerpt } = infoRead;
void _readExcerpt;

const detailRead: PassageDetail = {
	...infoReadWithoutExcerpt,
	paragraphs: ['The cat on the third floor keeps its own hours.'],
};

/** What the backend also sends, which the app doesn't read yet. */
const unread = { license: 'original', char_count: 47 };

/**
 * Loads fresh copies of the API and the Redux store, as a page load does,
 * so no test sees another's cache.
 *
 * @returns The store to dispatch to and the library's endpoints.
 */
async function setup() {
	vi.resetModules();
	const { store } = await import('@/store/store');
	const { passageEndpoints } = await import('@/store/api/passageEndpoints');
	return { store, endpoints: passageEndpoints.endpoints };
}

/**
 * Replaces fetch with a fake server that gives every request the same
 * answer, and records what it was sent.
 *
 * @param body - The answer's JSON.
 * @param status - The answer's status (200 by default).
 * @returns The requests received, in order.
 */
function fakeServer(body: unknown, status = 200): Request[] {
	const received: Request[] = [];
	vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
		const request = input instanceof Request ? input : new Request(input);
		received.push(request);
		// a new Response each time: a body can be read only once
		return new Response(JSON.stringify(body), {
			status,
			headers: { 'Content-Type': 'application/json' },
		});
	});
	return received;
}

/**
 * The address a request was sent to, as the server reads it.
 *
 * @param request - The request.
 * @returns Its path, and its query's names (sorted) and values.
 */
function addressOf(request: Request) {
	const url = new URL(request.url);
	return {
		path: url.pathname,
		names: [...url.searchParams.keys()].sort(),
		params: url.searchParams,
	};
}

afterEach(() => {
	vi.restoreAllMocks();
});

describe('passageEndpoints.getWorksPage (plan 12.3b)', () => {
	const page = { page: 1, limit: 10, lang: 'fr' as const };

	it("asks for one page of works, in the page's language", async () => {
		const { store, endpoints } = await setup();
		const received = fakeServer({ works: [], count: 0 });

		await store.dispatch(endpoints.getWorksPage.initiate(page));

		const { path, names, params } = addressOf(received[0]);
		expect(path).toBe(WORKS);
		expect(names).toEqual(['lang', 'limit', 'page']);
		expect(params.get('lang')).toBe('fr');
	});

	it('sends the form and the author when given, as one value each', async () => {
		const { store, endpoints } = await setup();
		const received = fakeServer({ works: [], count: 0 });

		await store.dispatch(
			endpoints.getWorksPage.initiate({
				...page,
				form: 'poem',
				author: 'Quill & Arden',
			})
		);

		const { names, params } = addressOf(received[0]);
		expect(names).toEqual(['author', 'form', 'lang', 'limit', 'page']);
		expect(params.get('form')).toBe('poem');
		expect(params.get('author')).toBe('Quill & Arden');
	});

	it("gives the app's works, never the backend's shape", async () => {
		const { store, endpoints } = await setup();
		fakeServer({ works: [{ ...work, ...unread }], count: 1 });

		const result = await store.dispatch(endpoints.getWorksPage.initiate(page));

		expect(result.data).toEqual({ works: [workRead], count: 1 });
	});
});

describe('passageEndpoints.getPassagesPage (plan 12.3b)', () => {
	const page = { page: 3, limit: 10, lang: 'en' as const };

	it("asks for one page of passages, in the page's language", async () => {
		const { store, endpoints } = await setup();
		const received = fakeServer({ passages: [], count: 0 });

		await store.dispatch(endpoints.getPassagesPage.initiate(page));

		const { path, names, params } = addressOf(received[0]);
		expect(path).toBe(PASSAGES);
		expect(names).toEqual(['lang', 'limit', 'page']);
		expect(params.get('page')).toBe('3');
	});

	it("sends a work's id and the form when given, the id by the backend's name", async () => {
		const { store, endpoints } = await setup();
		const received = fakeServer({ passages: [], count: 0 });

		await store.dispatch(
			endpoints.getPassagesPage.initiate({
				...page,
				workId: 'w1',
				form: 'prose',
			})
		);

		const { names, params } = addressOf(received[0]);
		expect(names).toEqual(['form', 'lang', 'limit', 'page', 'workId']);
		expect(params.get('workId')).toBe('w1');
		expect(params.get('form')).toBe('prose');
	});

	it("gives the app's passages, never the backend's shape", async () => {
		const { store, endpoints } = await setup();
		fakeServer({ passages: [{ ...info, ...unread }], count: 1 });

		const result = await store.dispatch(
			endpoints.getPassagesPage.initiate(page)
		);

		expect(result.data).toEqual({ passages: [infoRead], count: 1 });
	});

	it('gives a failed list as an error, with no data, instead of throwing', async () => {
		const { store, endpoints } = await setup();
		fakeServer({ error: 'Unexpected Error', code: 'INTERNAL_ERROR' }, 500);

		const result = await store.dispatch(
			endpoints.getPassagesPage.initiate(page)
		);

		expect(result.isError).toBe(true);
		expect(result.data).toBeUndefined();
	});
});

describe('passageEndpoints.getRandomPassages (plan 12.3b, as the articles: handoff §20)', () => {
	const ask = {
		count: 1,
		exclude: ['p2', 'p3'],
		lang: 'fr' as const,
		entry: 'k1',
	};

	it("asks for random passages in the page's language, leaving some out", async () => {
		const { store, endpoints } = await setup();
		const received = fakeServer({ passages: [] });

		await store.dispatch(endpoints.getRandomPassages.initiate(ask));

		const { path, names, params } = addressOf(received[0]);
		expect(path).toBe(`${PASSAGES}/random`);
		// the entry is the cache's, never sent
		expect(names).toEqual(['count', 'exclude', 'lang']);
		expect(params.get('count')).toBe('1');
		expect(params.get('exclude')).toBe('p2,p3');
	});

	it('sends no exclude when none is left out', async () => {
		const { store, endpoints } = await setup();
		const received = fakeServer({ passages: [] });

		await store.dispatch(
			endpoints.getRandomPassages.initiate({ ...ask, exclude: [] })
		);

		expect(addressOf(received[0]).names).toEqual(['count', 'lang']);
	});

	it('sends the search, the length and the form when there are some', async () => {
		const { store, endpoints } = await setup();
		const received = fakeServer({ passages: [] });

		await store.dispatch(
			endpoints.getRandomPassages.initiate({
				...ask,
				q: 'fog & rain',
				lengthBand: 'long',
				form: 'poem',
			})
		);

		const { names, params } = addressOf(received[0]);
		expect(names).toEqual(['count', 'exclude', 'form', 'lang', 'length', 'q']);
		expect(params.get('q')).toBe('fog & rain');
		expect(params.get('length')).toBe('long');
		expect(params.get('form')).toBe('poem');
	});

	it("gives the app's passages, with their text, never the backend's shape", async () => {
		const { store, endpoints } = await setup();
		fakeServer({ passages: [{ ...detail, ...unread }] });

		const result = await store.dispatch(
			endpoints.getRandomPassages.initiate(ask)
		);

		expect(result.data).toEqual([detailRead]);
	});

	it('asks once per entry, and again for a new one asking the same', async () => {
		const { store, endpoints } = await setup();
		const received = fakeServer({ passages: [] });

		await store.dispatch(endpoints.getRandomPassages.initiate(ask));
		await store.dispatch(endpoints.getRandomPassages.initiate(ask));
		await store.dispatch(
			endpoints.getRandomPassages.initiate({ ...ask, entry: 'k2' })
		);

		expect(received).toHaveLength(2);
	});

	it('gives "none left" as a 404 error with its code', async () => {
		const { store, endpoints } = await setup();
		fakeServer({ error: 'No matching passage', code: 'NO_MATCH' }, 404);

		const result = await store.dispatch(
			endpoints.getRandomPassages.initiate(ask)
		);

		expect(result.error).toEqual({
			status: 404,
			data: { error: 'No matching passage', code: 'NO_MATCH' },
		});
	});
});

describe('passageEndpoints.getPassage (plan 12.3b)', () => {
	it("asks for one passage by its id alone, and gives the app's shape", async () => {
		const { store, endpoints } = await setup();
		const received = fakeServer({ ...detail, ...unread });

		const result = await store.dispatch(endpoints.getPassage.initiate('p1'));

		const { path, names } = addressOf(received[0]);
		expect(path).toBe(`${PASSAGES}/p1`);
		// a passage is in its own language: none asked
		expect(names).toEqual([]);
		expect(result.data).toEqual(detailRead);
	});

	it('keeps an id with a slash or a question mark inside its own part of the path', async () => {
		// the id will come from the page's address, which anyone can write:
		// '../' left as it is would send the request to another route (K92)
		const { store, endpoints } = await setup();
		const received = fakeServer(detail);

		await store.dispatch(endpoints.getPassage.initiate('../auth/user?x=1'));

		const { path, names } = addressOf(received[0]);
		expect(path).toBe(`${PASSAGES}/..%2Fauth%2Fuser%3Fx%3D1`);
		expect(names).toEqual([]);
	});

	it("gives a passage the backend doesn't have as a 404 error with its code", async () => {
		const { store, endpoints } = await setup();
		fakeServer({ error: 'Passage not found', code: 'PASSAGE_NOT_FOUND' }, 404);

		const result = await store.dispatch(endpoints.getPassage.initiate('gone'));

		expect(result.error).toEqual({
			status: 404,
			data: { error: 'Passage not found', code: 'PASSAGE_NOT_FOUND' },
		});
	});
});
