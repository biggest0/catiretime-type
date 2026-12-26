import { act, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import { SAMPLE_TEXTS } from '@/constants/sampleText';
import { type TypingContent, useTypingContent } from '@/hooks/useTypingContent';
import i18n from '@/i18n/config';
import type { ParagraphCount } from '@/types/localStorageTypes';
import type { ArticleDetailDTO } from '@/types/articleDto';
import type { TextRequest } from '@/utils/typing/typingQuery';

const ID = '0ca44d28-1e3a-494d-bfbb-23948b6d4e96';

/**
 * The article as the backend sends it, its text in one language.
 *
 * @param lang - Which language's paragraphs.
 * @returns The answer's body.
 */
const articleIn = (lang: string): ArticleDetailDTO => ({
	_id: ID,
	title: `Cat Wins Election (${lang})`,
	summary: 'A landslide.',
	date_published: '2026-03-27T10:00:00.000Z',
	main_category: 'politics',
	sub_category: [],
	paragraphs: [`First paragraph (${lang}).`, `Second paragraph (${lang}).`],
});

/**
 * Replaces fetch: each answer in turn (the last one again after that), and
 * records what was asked.
 *
 * @param answers - Each answer's status and body; a body of `'hold'` never
 *   answers (a request still on its way).
 * @returns The requests, in order.
 */
function fakeServer(
	...answers: { status: number; body: unknown | 'hold' }[]
): Request[] {
	const received: Request[] = [];
	vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
		const request = input instanceof Request ? input : new Request(input);
		received.push(request);
		const { status, body } =
			answers[Math.min(received.length, answers.length) - 1];
		if (body === 'hold') return new Promise<Response>(() => {});
		// the article in the language asked for, unless the body is given
		const lang = new URL(request.url).searchParams.get('lang') ?? 'en';
		return new Response(JSON.stringify(body ?? articleIn(lang)), {
			status,
			headers: { 'Content-Type': 'application/json' },
		});
	});
	return received;
}

/** What each render of the probe got, in order. */
let seen: TypingContent[] = [];

interface ProbeProps {
	request: TextRequest;
	/** Paragraphs a run takes; 2 (the whole article) unless a test says. */
	paragraphs?: ParagraphCount;
	/** Which backup text; the first unless a test says. */
	backup?: number;
}

/**
 * Calls the hook and keeps what it gives, render by render.
 *
 * @param props - What the address asks for, and the hook's options.
 * @returns Nothing on screen.
 */
function Probe({ request, paragraphs = 2, backup = 0 }: ProbeProps) {
	seen.push(useTypingContent(request, { paragraphs, backup }));
	return null;
}

/**
 * Renders the probe.
 *
 * @param request - What the address asks for.
 * @param options - The paragraphs a run takes, and the backup text.
 * @returns What it got last, and Testing Library's result.
 */
function renderProbe(
	request: TextRequest,
	options: Omit<ProbeProps, 'request'> = {}
) {
	seen = [];
	const result = renderWithProviders(<Probe request={request} {...options} />);
	return { last: () => seen[seen.length - 1], ...result };
}

/** A ready result's paragraphs, joined. */
const textOf = (content: TypingContent) =>
	content.status === 'ready'
		? content.segments.map(({ text }) => text).join(' | ')
		: content.status;

/** A ready result's segments (the array itself), or `null`. */
const segmentsOf = (content: TypingContent) =>
	content.status === 'ready' ? content.segments : null;

const ARTICLE: TextRequest = { type: 'article', id: ID, from: 1 };

afterEach(async () => {
	vi.restoreAllMocks();
	await i18n.changeLanguage('en');
	localStorage.clear();
});

describe('useTypingContent', () => {
	it("gives the sample text in the page's language, asking nothing", async () => {
		const received = fakeServer({ status: 200, body: undefined });
		const { last } = renderProbe({ type: 'sample' });
		expect(last()).toEqual({
			status: 'ready',
			segments: SAMPLE_TEXTS.en[0],
			text: null,
			next: { type: 'otherBackup' },
		});

		await act(() => i18n.changeLanguage('fr'));

		expect(last()).toMatchObject({ segments: SAMPLE_TEXTS.fr[0] });
		expect(received).toHaveLength(0);
	});

	it('gives "not found" for an id that can\'t be one, asking nothing', () => {
		const received = fakeServer({ status: 200, body: undefined });
		const { last } = renderProbe({ type: 'notFound' });

		expect(last()).toEqual({ status: 'notFound' });
		expect(received).toHaveLength(0);
	});

	it("loads the article in the page's language, then gives its text and credit", async () => {
		const received = fakeServer({ status: 200, body: undefined });
		const { last } = renderProbe(ARTICLE);
		expect(last()).toEqual({ status: 'loading' });

		await waitFor(() => expect(last().status).toBe('ready'));

		expect(textOf(last())).toBe(
			'First paragraph (en). | Second paragraph (en).'
		);
		expect(last()).toMatchObject({
			text: { id: ID, title: 'Cat Wins Election (en)' },
		});
		const asked = new URL(received[0].url);
		expect(asked.pathname).toBe(`/api/articles/${ID}`);
		expect(asked.searchParams.get('lang')).toBe('en');
	});

	it('gives the same text at every render: a new one would start a new run', async () => {
		fakeServer({ status: 200, body: undefined });
		const { last, rerender } = renderProbe(ARTICLE);
		await waitFor(() => expect(last().status).toBe('ready'));
		const first = segmentsOf(last());

		rerender(<Probe request={{ type: 'article', id: ID, from: 1 }} />);

		expect(first).not.toBeNull();
		expect(segmentsOf(last())).toBe(first);
	});

	it('says loading for as long as the article is on its way', async () => {
		fakeServer({ status: 200, body: 'hold' });
		const { last } = renderProbe(ARTICLE);

		await act(async () => {});

		expect(last()).toEqual({ status: 'loading' });
	});

	it('gives "not found" when the backend has no such article', async () => {
		fakeServer({
			status: 404,
			body: { error: 'Article not found', code: 'ARTICLE_NOT_FOUND' },
		});
		const { last } = renderProbe(ARTICLE);

		await waitFor(() => expect(last()).toEqual({ status: 'notFound' }));
	});

	it('gives "not found" for an article with no paragraphs: nothing to type', async () => {
		fakeServer({ status: 200, body: { ...articleIn('en'), paragraphs: [] } });
		const { last } = renderProbe(ARTICLE);

		await waitFor(() => expect(last()).toEqual({ status: 'notFound' }));
	});

	it('gives "failed" for any other failure, and its retry asks again', async () => {
		const received = fakeServer(
			{ status: 500, body: { error: 'Internal server error' } },
			{ status: 200, body: undefined }
		);
		const { last } = renderProbe(ARTICLE);
		await waitFor(() => expect(last().status).toBe('failed'));

		const failed = last();
		act(() => {
			if (failed.status === 'failed') failed.retry();
		});

		await waitFor(() => expect(last().status).toBe('ready'));
		expect(received).toHaveLength(2);
	});

	it("loads the other language's text on a switch, never showing the old one meanwhile", async () => {
		fakeServer({ status: 200, body: undefined });
		const { last } = renderProbe(ARTICLE);
		await waitFor(() => expect(last().status).toBe('ready'));
		const before = seen.length;

		await act(() => i18n.changeLanguage('fr'));
		await waitFor(() => expect(textOf(last())).toContain('(fr)'));

		const meanwhile = seen.slice(before).map(textOf);
		expect(meanwhile.some((text) => text.includes('(en)'))).toBe(false);
		expect(meanwhile).toContain('loading');
	});

	it("takes the paragraphs the setting asks for, from the address's own (plan 11e)", async () => {
		fakeServer({ status: 200, body: undefined });
		const { last } = renderProbe(
			{ type: 'article', id: ID, from: 2 },
			{ paragraphs: 1 }
		);

		await waitFor(() => expect(last().status).toBe('ready'));

		expect(textOf(last())).toBe('Second paragraph (en).');
	});

	it("says what comes next: the article's next paragraph, then the backup texts", async () => {
		fakeServer({ status: 200, body: undefined });
		const first = renderProbe(ARTICLE, { paragraphs: 1 });
		await waitFor(() => expect(first.last().status).toBe('ready'));
		expect(first.last()).toMatchObject({
			next: { type: 'article', id: ID, from: 2 },
		});
		first.unmount();

		const second = renderProbe(
			{ type: 'article', id: ID, from: 2 },
			{ paragraphs: 1 }
		);
		await waitFor(() => expect(second.last().status).toBe('ready'));
		expect(second.last()).toMatchObject({ next: { type: 'backup' } });
	});

	it('gives the whole article, then the backup texts, for 2 paragraphs or more', async () => {
		fakeServer({ status: 200, body: undefined });
		const { last } = renderProbe(ARTICLE, { paragraphs: 4 });

		await waitFor(() => expect(last().status).toBe('ready'));

		expect(textOf(last())).toBe(
			'First paragraph (en). | Second paragraph (en).'
		);
		expect(last()).toMatchObject({ next: { type: 'backup' } });
	});

	it('gives a new text for a new count: a new run', async () => {
		fakeServer({ status: 200, body: undefined });
		const { last, rerender } = renderProbe(ARTICLE, { paragraphs: 2 });
		await waitFor(() => expect(last().status).toBe('ready'));

		rerender(<Probe request={ARTICLE} paragraphs={1} />);

		expect(textOf(last())).toBe('First paragraph (en).');
	});

	it('gives the backup text asked for, the other one next (owner, 11e)', () => {
		fakeServer({ status: 200, body: undefined });
		const { last, rerender } = renderProbe({ type: 'sample' }, { backup: 1 });

		expect(last()).toMatchObject({
			segments: SAMPLE_TEXTS.en[1],
			next: { type: 'otherBackup' },
		});

		// past the last, the first again: they loop
		rerender(<Probe request={{ type: 'sample' }} backup={2} />);
		expect(segmentsOf(last())).toBe(SAMPLE_TEXTS.en[0]);
	});
});
