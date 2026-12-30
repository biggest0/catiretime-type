import { afterEach, describe, expect, it, vi } from 'vitest';

import type { DrillDTO } from '@/types/drillDto';
import type { DrillLesson } from '@/types/drillTypes';

const LIST = '/api/typing/drills';

/** Two lessons as the backend sends them, in its order. */
const sent: DrillDTO[] = [
	{
		_id: 'd1',
		title: 'Accents: é and è',
		keys: 'éè',
		new_keys: 'éè',
		paragraphs: ['é è éè èé'],
	},
	{
		_id: 'd2',
		title: 'Brackets',
		keys: '()[]',
		new_keys: '()[]',
		paragraphs: ['( ) [ ] () []'],
	},
];

/** The same, as the app reads them. */
const read: DrillLesson[] = [
	{
		id: 'd1',
		title: 'Accents: é and è',
		keys: 'éè',
		newKeys: 'éè',
		paragraphs: ['é è éè èé'],
	},
	{
		id: 'd2',
		title: 'Brackets',
		keys: '()[]',
		newKeys: '()[]',
		paragraphs: ['( ) [ ] () []'],
	},
];

/**
 * Loads fresh copies of the API and the Redux store, as a page load does,
 * so no test sees another's cache.
 *
 * @returns The store to dispatch to and the drill endpoints.
 */
async function setup() {
	vi.resetModules();
	const { store } = await import('@/store/store');
	const { drillEndpoints } = await import('@/store/api/drillEndpoints');
	return { store, endpoints: drillEndpoints.endpoints };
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

afterEach(() => {
	vi.restoreAllMocks();
});

describe('drillEndpoints.getDrillLessons (plan 12.3c)', () => {
	it("asks for every lesson, their titles in the page's language", async () => {
		const { store, endpoints } = await setup();
		const received = fakeServer({ drills: [] });

		await store.dispatch(endpoints.getDrillLessons.initiate({ lang: 'fr' }));

		const url = new URL(received[0].url);
		expect(url.pathname).toBe(LIST);
		expect([...url.searchParams.keys()]).toEqual(['lang']);
		expect(url.searchParams.get('lang')).toBe('fr');
	});

	it("gives the app's lessons, in the backend's order, never its shape", async () => {
		const { store, endpoints } = await setup();
		fakeServer({
			drills: sent.map((lesson, index) => ({ ...lesson, position: index + 1 })),
		});

		const result = await store.dispatch(
			endpoints.getDrillLessons.initiate({ lang: 'en' })
		);

		expect(result.data).toEqual(read);
	});

	it('keeps the list per language: asked once, another language again', async () => {
		const { store, endpoints } = await setup();
		const received = fakeServer({ drills: [] });

		await store.dispatch(endpoints.getDrillLessons.initiate({ lang: 'en' }));
		await store.dispatch(endpoints.getDrillLessons.initiate({ lang: 'en' }));
		await store.dispatch(endpoints.getDrillLessons.initiate({ lang: 'fr' }));

		expect(
			received.map((request) => new URL(request.url).searchParams.get('lang'))
		).toEqual(['en', 'fr']);
	});

	it('gives a failed list as an error, with no data, instead of throwing', async () => {
		const { store, endpoints } = await setup();
		fakeServer({ error: 'Unexpected Error', code: 'INTERNAL_ERROR' }, 500);

		const result = await store.dispatch(
			endpoints.getDrillLessons.initiate({ lang: 'en' })
		);

		expect(result.isError).toBe(true);
		expect(result.data).toBeUndefined();
	});
});
