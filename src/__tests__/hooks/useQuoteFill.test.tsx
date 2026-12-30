import { act, screen, waitFor } from '@testing-library/react';
import {
	useLocation,
	useNavigationType,
	useSearchParams,
} from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import { useQuoteFill } from '@/hooks/useQuoteFill';
import { useGetQuoteQuery } from '@/store/api/quoteEndpoints';
import type { QuoteDTO } from '@/types/quoteDto';
import { isInPageNavigation } from '@/utils/a11y/inPageNavigation';
import { readSeen, writeSeen } from '@/utils/storage/seenTexts';
import { readSearch, readTextRequest } from '@/utils/typing/typingQuery';

const A = '0ca44d28-1e3a-494d-bfbb-23948b6d4e96';
const B = '7d1e5f3a-2b4c-4d6e-8f90-a1b2c3d4e5f6';
const SEEN = [
	'd4e5f6a7-b8c9-4d0e-8f1a-3b4c5d6e7f80',
	'e5f6a7b8-c9d0-4e1f-8a2b-4c5d6e7f8091',
];

/**
 * A quote as the backend sends it: an original line by a made-up author
 * (plan §5.4).
 *
 * @param id - Its id.
 * @returns The quote.
 */
const quoteDto = (id: string): QuoteDTO => ({
	_id: id,
	text: `The cat on the third floor keeps its own hours (${id.slice(0, 4)}).`,
	author: 'Mara Quill',
	work_title: 'Notes from the Third Floor',
	year: 1911,
	lang: 'en',
	tags: [],
	length: 'short',
});

/** An answer of the random route: its status and body. */
type Answer = { status: number; body: unknown } | 'hold';

/** The random route's answer with this quote. */
const one = (id: string): Answer => ({
	status: 200,
	body: { quotes: [quoteDto(id)] },
});

/** The random route's "none left". */
const NONE_LEFT: Answer = {
	status: 404,
	body: { error: 'No matching text', code: 'NO_MATCH' },
};

/**
 * Replaces fetch: the random route gives each answer in turn (the last
 * again after that); any quote by its id is that quote.
 *
 * @param answers - The random route's answers.
 * @returns The random route's requests, and every request's path.
 */
function fakeServer(...answers: Answer[]) {
	const random: URL[] = [];
	const paths: string[] = [];
	vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
		const request = input instanceof Request ? input : new Request(input);
		const url = new URL(request.url);
		paths.push(url.pathname);
		let status = 200;
		let body: unknown;
		if (url.pathname === '/api/typing/quotes/random') {
			random.push(url);
			const answer = answers[Math.min(random.length, answers.length) - 1];
			if (answer === 'hold') return new Promise<Response>(() => {});
			({ status, body } = answer);
		} else {
			body = quoteDto(url.pathname.split('/').pop()!);
		}
		return new Response(JSON.stringify(body), {
			status,
			headers: { 'Content-Type': 'application/json' },
		});
	});
	return { random, paths };
}

/**
 * Reads the address's quote by its id, as the page does, and shows its
 * author once there.
 *
 * @param props.id - The quote's id.
 * @returns Its author, once there.
 */
function Reader({ id }: { id: string }) {
	const { currentData } = useGetQuoteQuery(id);
	return <span data-testid="author">{currentData?.author ?? ''}</span>;
}

/**
 * Calls the hook as the content does, for the address's quote: from the
 * address alone (a probe given a fixed request would never see what it
 * wrote, CLAUDE.md). Shows the fill's state, the address and how it last
 * changed, and reads the quote by id.
 *
 * @returns The three, and the reader.
 */
function Probe() {
	const [params] = useSearchParams();
	const location = useLocation();
	const navigationType = useNavigationType();
	const request = readTextRequest(params);
	const fill = useQuoteFill(
		request.type === 'quote'
			? { id: request.id, search: readSearch(params) }
			: null
	);
	return (
		<>
			<span data-testid="fill">{fill.status}</span>
			<span data-testid="address">{location.search}</span>
			<span data-testid="how">
				{navigationType}
				{isInPageNavigation(location.state) ? ', in the page' : ''}
			</span>
			{fill.status === 'failed' && (
				<button type="button" onClick={fill.retry}>
					Retry
				</button>
			)}
			{request.type === 'quote' && request.id && <Reader id={request.id} />}
		</>
	);
}

/** The fill's state. */
const fillState = () => screen.getByTestId('fill').textContent;

/** The address's query. */
const address = () => screen.getByTestId('address').textContent;

/**
 * Renders the probe at an address.
 *
 * @param route - The page's address.
 * @param strict - Under Strict Mode.
 * @returns Testing Library's result.
 */
const renderAt = (route: string, strict = false) =>
	renderWithProviders(<Probe />, { route, reactStrictMode: strict });

beforeEach(() => {
	// a new number at each call, as React Router makes each entry's key
	let call = 0;
	vi.spyOn(Math, 'random').mockImplementation(() => 0.01 + ++call * 1e-6);
});

afterEach(() => {
	vi.restoreAllMocks();
	sessionStorage.clear();
});

describe('useQuoteFill (plan 12.5b)', () => {
	it("asks for one random quote for an address with none, in the page's language", async () => {
		const { random } = fakeServer(one(A));
		renderAt('/?kind=quote');
		expect(fillState()).toBe('filling');

		await waitFor(() => expect(random).toHaveLength(1));

		expect(random[0].searchParams.get('count')).toBe('1');
		expect(random[0].searchParams.get('lang')).toBe('en');
		expect(random[0].searchParams.has('exclude')).toBe(false);
	});

	it("writes the quote's id into the address, as the page's own change", async () => {
		fakeServer(one(A));
		renderAt('/?kind=quote');

		await waitFor(() => expect(address()).toBe(`?kind=quote&id=${A}`));

		// the same entry rewritten, so Back skips the address with none, and
		// marked as the page's own: focus, scroll and the language line stay
		expect(screen.getByTestId('how')).toHaveTextContent('REPLACE, in the page');
		expect(fillState()).toBe('done');
	});

	it('puts the quote where the page reads it by id: no second request', async () => {
		const { paths } = fakeServer(one(A));
		renderAt('/?kind=quote');

		await waitFor(() =>
			expect(screen.getByTestId('author')).toHaveTextContent('Mara Quill')
		);
		expect(paths).not.toContain(`/api/typing/quotes/${A}`);
	});

	it('leaves out the quotes this tab has shown, the latest first', async () => {
		writeSeen({ practice: [], article: [], quote: SEEN });
		const { random } = fakeServer(one(A));
		renderAt('/?kind=quote');

		await waitFor(() => expect(random).toHaveLength(1));

		expect(random[0].searchParams.get('exclude')).toBe(`${SEEN[1]},${SEEN[0]}`);
	});

	it('remembers a quote once shown, the latest last, and asks nothing for it', async () => {
		writeSeen({ practice: [3], article: [], quote: [A, SEEN[0]] });
		const { random } = fakeServer(one(B));
		renderAt(`/?kind=quote&id=${A}`);

		await waitFor(() => expect(readSeen().quote).toEqual([SEEN[0], A]));
		expect(readSeen().practice).toEqual([3]);
		expect(random).toHaveLength(0);
		expect(fillState()).toBe('done');
	});

	it('starts a new round once every quote has been shown, never the last one again', async () => {
		writeSeen({ practice: [], article: [], quote: SEEN });
		const { random } = fakeServer(NONE_LEFT, one(A));
		renderAt('/?kind=quote');

		await waitFor(() => expect(address()).toBe(`?kind=quote&id=${A}`));

		expect(random).toHaveLength(2);
		// the second leaves out only the last one shown
		expect(random[1].searchParams.get('exclude')).toBe(SEEN[1]);
		// and the tab forgot the others: a new round
		expect(readSeen().quote).toEqual([SEEN[1], A]);
	});

	it('says there is none when no quote exists at all', async () => {
		writeSeen({ practice: [], article: [], quote: SEEN });
		const { random } = fakeServer(NONE_LEFT);
		renderAt('/?kind=quote');

		await waitFor(() => expect(fillState()).toBe('none'));
		// all left out, then only the last, then none left out
		expect(random.map((url) => url.searchParams.get('exclude'))).toEqual([
			`${SEEN[1]},${SEEN[0]}`,
			SEEN[1],
			null,
		]);
		expect(address()).toBe('?kind=quote');
	});

	it('fails with a retry for any other failure, which asks again', async () => {
		const { random } = fakeServer(
			{ status: 500, body: { error: 'Boom', code: 'INTERNAL_ERROR' } },
			one(A)
		);
		renderAt('/?kind=quote');

		await waitFor(() => expect(fillState()).toBe('failed'));
		await act(async () => {
			screen.getByRole('button', { name: 'Retry' }).click();
		});

		await waitFor(() => expect(address()).toBe(`?kind=quote&id=${A}`));
		expect(random).toHaveLength(2);
	});

	it('asks once under Strict Mode, and writes what it got', async () => {
		const { random } = fakeServer(one(A));
		renderAt('/?kind=quote', true);

		await waitFor(() => expect(address()).toBe(`?kind=quote&id=${A}`));
		expect(random).toHaveLength(1);
	});

	it('sends the search, and keeps it in the address it writes', async () => {
		const { random } = fakeServer(one(A));
		renderAt('/?kind=quote&q=third%20floor');

		await waitFor(() =>
			expect(address()).toBe(`?kind=quote&id=${A}&q=third+floor`)
		);
		expect(random[0].searchParams.get('q')).toBe('third floor');
	});

	it('starts no new round for a search with none left: the memory stays', async () => {
		writeSeen({ practice: [], article: [], quote: SEEN });
		fakeServer(NONE_LEFT);
		renderAt('/?kind=quote&q=kettle');

		await waitFor(() => expect(fillState()).toBe('none'));
		expect(readSeen().quote).toEqual(SEEN);
	});
});
