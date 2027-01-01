import { act, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import {
	useLocation,
	useNavigationType,
	useSearchParams,
} from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import { useTextFill } from '@/hooks/useTextFill';
import { useGetPassageQuery } from '@/store/api/passageEndpoints';
import { useGetQuoteQuery } from '@/store/api/quoteEndpoints';
import type { LengthBand } from '@/types/contentTypes';
import type { PassageDetailDTO } from '@/types/passageDto';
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

/** Nothing seen, of any kind. */
const NONE_SEEN = { practice: [], article: [], quote: [], prose: [], poem: [] };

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

/**
 * A passage as the backend sends it: original lines by a made-up author
 * (plan §5.4), of the form asked for.
 *
 * @param id - Its id.
 * @param form - Its work's form.
 * @returns The passage.
 */
const passageDto = (id: string, form: 'prose' | 'poem'): PassageDetailDTO => ({
	_id: id,
	work_id: 'f1e2d3c4-b5a6-4978-8a6b-5c4d3e2f1a0b',
	work_title: 'Small Hours',
	author: 'Jules Arden',
	form,
	lang: 'en',
	title: 'The Kettle',
	position: 1,
	length: 'short',
	paragraphs: [
		`The kettle sings at six (${id.slice(0, 4)}).\nThe cat replies.`,
	],
	year: 1908,
});

/**
 * An answer of a random route: a text by its id, "none left", any other
 * failure, or no answer yet.
 */
type Answer =
	{ id: string } | { status: number; code: string } | 'none' | 'hold';

/** The random route's answer with this text. */
const one = (id: string): Answer => ({ id });

/** The random route's "none left". */
const NONE_LEFT: Answer = 'none';

/**
 * Replaces fetch: a random route (the quotes' or the passages') gives each
 * answer in turn (the last again after that); any text by its id is that
 * text.
 *
 * @param answers - The random routes' answers.
 * @returns The random routes' requests, and every request's path.
 */
function fakeServer(...answers: Answer[]) {
	const random: URL[] = [];
	const paths: string[] = [];
	vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
		const request = input instanceof Request ? input : new Request(input);
		const url = new URL(request.url);
		paths.push(url.pathname);
		const quotes = url.pathname.startsWith('/api/typing/quotes/');
		const form = url.searchParams.get('form') === 'poem' ? 'poem' : 'prose';
		const text = (id: string) => (quotes ? quoteDto(id) : passageDto(id, form));
		let status = 200;
		let body: unknown;
		if (url.pathname.endsWith('/random')) {
			random.push(url);
			const answer = answers[Math.min(random.length, answers.length) - 1];
			if (answer === 'hold') return new Promise<Response>(() => {});
			if (answer === 'none') {
				status = 404;
				body = { error: 'No matching text', code: 'NO_MATCH' };
			} else if ('code' in answer) {
				({ status } = answer);
				body = { error: 'Boom', code: answer.code };
			} else {
				body = quotes
					? { quotes: [text(answer.id)] }
					: { passages: [text(answer.id)] };
			}
		} else {
			body = text(url.pathname.split('/').pop()!);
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
function QuoteReader({ id }: { id: string }) {
	const { currentData } = useGetQuoteQuery(id);
	return <span data-testid="author">{currentData?.author ?? ''}</span>;
}

/**
 * Reads the address's passage by its id, as the page does, and shows its
 * author once there.
 *
 * @param props.id - The passage's id.
 * @returns Its author, once there.
 */
function PassageReader({ id }: { id: string }) {
	const { currentData } = useGetPassageQuery(id);
	return <span data-testid="author">{currentData?.author ?? ''}</span>;
}

/** The length the probe starts with (plan 12.5d): none unless a test says. */
let startLength: LengthBand | null = null;

/**
 * Calls the hook as the content does, for the address's quote or passage:
 * from the address alone (a probe given a fixed request would never see
 * what it wrote, CLAUDE.md), with the length chosen (`startLength`, and
 * "Any Length" to drop it, as the page's button does). Shows the fill's
 * state, the address and how it last changed, and reads the text by id.
 *
 * @returns The three, the reader and the button.
 */
function Probe() {
	const [params] = useSearchParams();
	const location = useLocation();
	const navigationType = useNavigationType();
	const [lengthBand, setLengthBand] = useState(startLength);
	const request = readTextRequest(params);
	const fill = useTextFill(
		request.type === 'quote' ||
			request.type === 'prose' ||
			request.type === 'poem'
			? {
					kind: request.type,
					id: request.id,
					search: readSearch(params),
					lengthBand,
				}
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
			{request.type === 'quote' && request.id && (
				<QuoteReader id={request.id} />
			)}
			{(request.type === 'prose' || request.type === 'poem') && request.id && (
				<PassageReader id={request.id} />
			)}
			<button type="button" onClick={() => setLengthBand(null)}>
				Any Length
			</button>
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
	startLength = null;
});

describe('useTextFill: a quote (plan 12.5b)', () => {
	it("asks for one random quote for an address with none, in the page's language", async () => {
		const { random } = fakeServer(one(A));
		renderAt('/?kind=quote');
		expect(fillState()).toBe('filling');

		await waitFor(() => expect(random).toHaveLength(1));

		expect(random[0].pathname).toBe('/api/typing/quotes/random');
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
		writeSeen({ ...NONE_SEEN, quote: SEEN });
		const { random } = fakeServer(one(A));
		renderAt('/?kind=quote');

		await waitFor(() => expect(random).toHaveLength(1));

		expect(random[0].searchParams.get('exclude')).toBe(`${SEEN[1]},${SEEN[0]}`);
	});

	it('remembers a quote once shown, the latest last, and asks nothing for it', async () => {
		writeSeen({ ...NONE_SEEN, practice: [3], quote: [A, SEEN[0]] });
		const { random } = fakeServer(one(B));
		renderAt(`/?kind=quote&id=${A}`);

		await waitFor(() => expect(readSeen().quote).toEqual([SEEN[0], A]));
		expect(readSeen().practice).toEqual([3]);
		expect(random).toHaveLength(0);
		expect(fillState()).toBe('done');
	});

	it('starts a new round once every quote has been shown, never the last one again', async () => {
		writeSeen({ ...NONE_SEEN, quote: SEEN });
		const { random } = fakeServer(NONE_LEFT, one(A));
		renderAt('/?kind=quote');

		await waitFor(() => expect(address()).toBe(`?kind=quote&id=${A}`));

		expect(random).toHaveLength(2);
		// the second leaves out only the last one shown
		expect(random[1].searchParams.get('exclude')).toBe(SEEN[1]);
		// and the tab forgot the others: a new round. Waited for: the quote
		// is remembered in an effect after the address shows it, which under
		// a full run's load can come a moment after (1 run in 8, 12.5f)
		await waitFor(() => expect(readSeen().quote).toEqual([SEEN[1], A]));
	});

	it('says there is none when no quote exists at all', async () => {
		writeSeen({ ...NONE_SEEN, quote: SEEN });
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
			{ status: 500, code: 'INTERNAL_ERROR' },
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
		writeSeen({ ...NONE_SEEN, quote: SEEN });
		fakeServer(NONE_LEFT);
		renderAt('/?kind=quote&q=kettle');

		await waitFor(() => expect(fillState()).toBe('none'));
		expect(readSeen().quote).toEqual(SEEN);
	});
});

describe('useTextFill: a passage, Prose or Poems (plan 12.5c)', () => {
	it("asks for one random passage of the kind's form, in the page's language", async () => {
		const { random } = fakeServer(one(A));
		renderAt('/?kind=poem');

		await waitFor(() => expect(random).toHaveLength(1));

		expect(random[0].pathname).toBe('/api/typing/passages/random');
		expect(random[0].searchParams.get('form')).toBe('poem');
		expect(random[0].searchParams.get('count')).toBe('1');
		expect(random[0].searchParams.get('lang')).toBe('en');
		expect(random[0].searchParams.has('exclude')).toBe(false);
	});

	it('writes its id in under its kind, and puts it where the page reads it: no second request', async () => {
		const { paths } = fakeServer(one(A));
		renderAt('/?kind=prose&q=kettle');

		await waitFor(() => expect(address()).toBe(`?kind=prose&id=${A}&q=kettle`));
		expect(screen.getByTestId('how')).toHaveTextContent('REPLACE, in the page');
		await waitFor(() =>
			expect(screen.getByTestId('author')).toHaveTextContent('Jules Arden')
		);
		expect(paths).not.toContain(`/api/typing/passages/${A}`);
	});

	it("leaves out the passages of its kind this tab has shown, not another kind's", async () => {
		writeSeen({ ...NONE_SEEN, quote: [B], prose: [SEEN[0]], poem: SEEN });
		const { random } = fakeServer(one(A));
		renderAt('/?kind=poem');

		await waitFor(() => expect(random).toHaveLength(1));

		expect(random[0].searchParams.get('exclude')).toBe(`${SEEN[1]},${SEEN[0]}`);
	});

	it('remembers a passage once shown, under its kind', async () => {
		writeSeen({ ...NONE_SEEN, prose: [B] });
		fakeServer();
		renderAt(`/?kind=poem&id=${A}`);

		await waitFor(() => expect(readSeen().poem).toEqual([A]));
		expect(readSeen().prose).toEqual([B]);
	});

	it("starts a new round of its kind only: the other kinds' memory stays", async () => {
		writeSeen({ ...NONE_SEEN, quote: [B], prose: [SEEN[0]], poem: SEEN });
		fakeServer(NONE_LEFT, one(A));
		renderAt('/?kind=poem');

		await waitFor(() => expect(address()).toBe(`?kind=poem&id=${A}`));

		// waited for, as the quotes' round above: remembered in an effect
		await waitFor(() =>
			expect(readSeen()).toEqual({
				...NONE_SEEN,
				quote: [B],
				prose: [SEEN[0]],
				poem: [SEEN[1], A],
			})
		);
	});
});

describe('useTextFill: a length chosen (plan 12.5d)', () => {
	it('sends it with the random request, as the backend names it, for quotes and passages', async () => {
		startLength = 'short';
		const { random } = fakeServer(one(A));
		const quote = renderAt('/?kind=quote');
		await waitFor(() => expect(random).toHaveLength(1));
		quote.unmount();

		startLength = 'long';
		renderAt('/?kind=poem');
		await waitFor(() => expect(random).toHaveLength(2));

		expect(random.map((url) => url.searchParams.get('length'))).toEqual([
			'short',
			'long',
		]);
	});

	it('sends none for Any', async () => {
		const { random } = fakeServer(one(A));
		renderAt('/?kind=prose');

		await waitFor(() => expect(random).toHaveLength(1));
		expect(random[0].searchParams.has('length')).toBe(false);
	});

	it('asks again from the start when the length changes on the same entry (Any Length)', async () => {
		startLength = 'long';
		const { random } = fakeServer(NONE_LEFT, one(A));
		renderAt('/?kind=poem');
		await waitFor(() => expect(fillState()).toBe('none'));

		await act(async () => {
			screen.getByRole('button', { name: 'Any Length' }).click();
		});

		await waitFor(() => expect(address()).toBe(`?kind=poem&id=${A}`));
		expect(random[random.length - 1].searchParams.has('length')).toBe(false);
	});

	it('starts no new round with a length: its none left may be none of that length at all', async () => {
		writeSeen({ ...NONE_SEEN, quote: SEEN });
		startLength = 'medium';
		fakeServer(NONE_LEFT);
		renderAt('/?kind=quote');

		await waitFor(() => expect(fillState()).toBe('none'));
		expect(readSeen().quote).toEqual(SEEN);
	});
});
