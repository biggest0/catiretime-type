import { skipToken } from '@reduxjs/toolkit/query/react';
import { useMemo } from 'react';

import { PRACTICE_TEXTS } from '@/constants/practiceTexts';
import { useArticleFill } from '@/hooks/useArticleFill';
import { useLanguage } from '@/hooks/useLanguage';
import { useTextFill } from '@/hooks/useTextFill';
import type { Language } from '@/i18n/types';
import {
	mapArticleDetailToTypingText,
	mapPassageToTypingText,
	mapQuoteToTypingText,
} from '@/mappers/typingTextMapper';
import { useGetArticleDetailQuery } from '@/store/api/articleEndpoints';
import {
	useGetPassageQuery,
	useGetPassagesPageQuery,
} from '@/store/api/passageEndpoints';
import { useGetQuoteQuery } from '@/store/api/quoteEndpoints';
import type { LengthChoice, ParagraphCount } from '@/types/localStorageTypes';
import type { ArticleText, TextSegment, TypingText } from '@/types/typingTypes';
import {
	nextInWork,
	WORK_PAGE_SIZE,
	workPageAfter,
} from '@/utils/typing/passageOrder';
import { paragraphRun } from '@/utils/typing/paragraphRun';
import type { ChosenRequest, PassageKind } from '@/utils/typing/typingQuery';

/**
 * What Next goes to after a run (plan 11e, 11g, 11g-2): the run's articles
 * from where it stopped (none left: random ones), a Practice text not seen
 * yet (on a Practice text), a random quote (on a quote, 12.5b), or the
 * work's next passage of a prose passage or a poem, `null` for a random
 * one of the kind (12.5c: after the work's last, or with a search).
 */
export type NextText =
	| { type: 'article'; ids: readonly string[]; from: number }
	| { type: 'practice' }
	| { type: 'quote' }
	| { type: PassageKind; id: string | null };

/** What the typing page has to show in the text's place (plan 11d). */
export type TypingContent =
	/**
	 * A text to type: its segments, the texts it's from (the run's articles,
	 * or its quote or passage; none for Practice), what's next.
	 */
	| {
			status: 'ready';
			segments: readonly TextSegment[];
			texts: readonly TypingText[];
			next: NextText;
	  }
	/** An article, a quote or a passage on its way. */
	| { status: 'loading' }
	/**
	 * No such article, quote or passage (or one of the other kind: a poem
	 * under Prose), or one with nothing to type.
	 */
	| { status: 'notFound' }
	/** No text of the kind holds the search (plan 11g-3b). */
	| { status: 'noMatch' }
	/**
	 * No quote or passage of the kind has the length chosen (plan 12.5d;
	 * owner: 3a), with no search (with one, it's "no match").
	 */
	| { status: 'noLength' }
	/** The request failed; `retry` asks again. */
	| { status: 'failed'; retry: () => void };

/** How much to type, beyond what the address says (plan 11e). */
export interface TypingContentOptions {
	/** How many paragraphs a run of articles takes (the setting). */
	paragraphs: ParagraphCount;
	/** The address's search (`readSearch`, 11g-3b): random articles match it. */
	search: string | null;
	/**
	 * The length chosen for quotes and passages (the setting, 12.5d): a
	 * random one has it; one the address names is typed as it is.
	 */
	lengthBand: LengthChoice;
}

/** The address's articles, read by id. */
type ListedArticles =
	| { status: 'ready'; texts: readonly ArticleText[] }
	| { status: 'loading' }
	| { status: 'notFound' }
	| { status: 'failed'; retry: () => void };

/** No article listed: one array for every render. */
const NO_IDS: readonly string[] = [];

/**
 * Whether a failed request's answer was a 404 (the backend's
 * `ARTICLE_NOT_FOUND`).
 *
 * @param error - RTK Query's error.
 * @returns `true` for a 404.
 */
function isNotFound(error: unknown): boolean {
	return (
		typeof error === 'object' &&
		error !== null &&
		'status' in error &&
		error.status === 404
	);
}

/**
 * Reads the address's articles by id, in the page's language (plan 11d,
 * 11g-2). A run lists four at most (`MAX_RUN_ARTICLES`), so there are four
 * reads, the ones not listed skipped: a hook is called the same way every
 * render. Each is cached per id and language (`getArticleDetail`), the
 * random ones too, put there as they come (`useArticleFill`). `currentData`,
 * not `data`: after a language switch, `data` would still hold the old
 * language's article while the new one loads, and a run would start on
 * it; this way the page says it's loading. The texts are made once per
 * answer (`useMemo`): the run starts again on a new array.
 *
 * @param ids - The address's articles, up to four.
 * @param lang - The page's language.
 * @returns The articles as texts, in order, once all are in; or loading,
 *   not found (a 404 for one of them) or failed (anything else).
 */
function useListedArticles(
	ids: readonly string[],
	lang: Language
): ListedArticles {
	const first = useGetArticleDetailQuery(
		ids[0] ? { id: ids[0], lang } : skipToken
	);
	const second = useGetArticleDetailQuery(
		ids[1] ? { id: ids[1], lang } : skipToken
	);
	const third = useGetArticleDetailQuery(
		ids[2] ? { id: ids[2], lang } : skipToken
	);
	const fourth = useGetArticleDetailQuery(
		ids[3] ? { id: ids[3], lang } : skipToken
	);
	const reads = [first, second, third, fourth].slice(0, ids.length);

	const one = first.currentData;
	const two = second.currentData;
	const three = third.currentData;
	const four = fourth.currentData;
	const count = ids.length;
	const texts = useMemo(() => {
		const answers = [one, two, three, four]
			.slice(0, count)
			.filter((answer) => answer !== undefined);
		// all in, or none yet
		return answers.length === count
			? answers.map(mapArticleDetailToTypingText)
			: null;
	}, [one, two, three, four, count]);

	const failed = reads.find((read) => read.isError && !read.isFetching);
	if (failed) {
		if (isNotFound(failed.error)) return { status: 'notFound' };
		return {
			status: 'failed',
			retry: () => {
				for (const read of reads) if (read.isError) void read.refetch();
			},
		};
	}
	return texts ? { status: 'ready', texts } : { status: 'loading' };
}

/**
 * The text the typing page's address asks for (plan 11d, 11e, 11g, 11g-2),
 * in the page's language: a Practice text at once, by its number (one
 * that is none is "not found"), or a run of articles' paragraphs:
 * `paragraphs` of them, in order, from the address's `from` in the first
 * article it lists, then on into the next (`paragraphRun`). What the
 * listed articles can't give (none listed, or past the last one's end) is
 * filled with random ones, written into the address (`useArticleFill`);
 * meanwhile the page says it's loading. The run is made once per answer,
 * start and count (`useMemo`): the run starts again on a new array, so the
 * same text must be the same array at every render.
 *
 * "Not found": a 404 for a listed article, or a first article with
 * nothing to type, or no article at all; with a search (11g-3b), no
 * article at all is "no match", as is a Practice search none holds. Next
 * goes on from where the run stopped: the listed articles' next paragraph,
 * then random ones.
 *
 * A quote (12.5b): one a run (owner, 12.5b: 2a), read by its id with no
 * language (it's in one: 1a, so a language switch keeps it, the same
 * array), or, with none, a random one written in (`useTextFill`);
 * credited to its author and work; Next a random one. "Not found" for a
 * 404, or no quote at all; "no match" with a search and none.
 *
 * A prose passage or a poem (12.5c; owner: 1b, two kinds), the same way:
 * one a run, by its id, a poem line by line (`mapPassageToTypingText`); a
 * passage of the other kind is "not found" (a poem's id under Prose). Next
 * is the work's next passage (owner, 12.5c: 2a), found in the page of the
 * work's list that holds the next position (`workPageAfter`), asked in the
 * work's own language as soon as the passage is shown, so it's there by
 * the finish; a random one of the kind after the work's last, while the
 * list is on its way or if it fails, and with a search (another match:
 * the next passage may not hold it; the list isn't asked then) or a
 * length chosen (12.5d, the same way). A random one has that length
 * (owner, 12.5d: 2b, from the next text: one the address names is typed
 * as it is); none of it is `noLength` (with a search, `noMatch`).
 *
 * @param request - What the address asks for, its text chosen (`useChosenText`).
 * @param options - The paragraphs a run takes, and the search.
 * @returns What to show, e.g. `{ status: 'ready', segments, texts, next }`.
 */
export function useTypingContent(
	request: ChosenRequest,
	{ paragraphs, search, lengthBand }: TypingContentOptions
): TypingContent {
	const language = useLanguage();
	const ids = request.type === 'article' ? request.ids : NO_IDS;
	const from = request.type === 'article' ? request.from : 1;
	const listed = useListedArticles(ids, language);
	const listedTexts = listed.status === 'ready' ? listed.texts : null;
	const run = useMemo(
		() => (listedTexts ? paragraphRun(listedTexts, from, paragraphs) : null),
		[listedTexts, from, paragraphs]
	);
	// a quote, a prose passage or a poem by its id (each in one language:
	// none asked for), or a random one written in
	const one =
		request.type === 'quote' ||
		request.type === 'prose' ||
		request.type === 'poem'
			? request
			: null;
	const quoteRead = useGetQuoteQuery(
		one?.type === 'quote' && one.id ? one.id : skipToken
	);
	const passageRead = useGetPassageQuery(
		one && one.type !== 'quote' && one.id ? one.id : skipToken
	);
	const quoteData = quoteRead.currentData;
	const passageData = passageRead.currentData;
	// the passage, if it's of the kind asked: a poem is no prose passage
	const passage =
		passageData && passageData.form === one?.type ? passageData : undefined;
	const oneTexts = useMemo(() => {
		if (quoteData) return [mapQuoteToTypingText(quoteData)];
		return passage ? [mapPassageToTypingText(passage)] : null;
	}, [quoteData, passage]);
	// the length a random one must have (owner, 12.5d: 2b, from the next
	// text): none for Any
	const band = lengthBand === 'any' ? null : lengthBand;
	const oneFill = useTextFill(
		one ? { kind: one.type, id: one.id, search, lengthBand: band } : null
	);
	// the work's next passage (owner, 12.5c: 2a), from the page of its list
	// that holds it, in the work's language; none asked with a search or a
	// length (12.5d): Next is then another of them, the next passage maybe
	// not one
	const workRead = useGetPassagesPageQuery(
		passage && search === null && band === null
			? {
					page: workPageAfter(passage.position),
					limit: WORK_PAGE_SIZE,
					lang: passage.lang,
					workId: passage.workId,
				}
			: skipToken
	);
	const workPage = workRead.currentData;
	const nextId =
		passage && workPage
			? nextInWork(workPage.passages, passage.position)
			: null;
	const fill = useArticleFill(
		request.type === 'article' && run
			? {
					ids,
					from,
					missing: run.missing,
					taken: run.taken.map(({ id }) => id),
					search,
				}
			: null
	);

	if (request.type === 'practice') {
		const practice = PRACTICE_TEXTS.find(({ id }) => id === request.id);
		if (!practice) return { status: 'notFound' };
		return {
			status: 'ready',
			segments: practice.segments[language],
			texts: [],
			next: { type: 'practice' },
		};
	}
	if (request.type === 'notFound') return { status: 'notFound' };
	if (request.type === 'noMatch') return { status: 'noMatch' };

	if (one) {
		// none named: a random one on its way into the address
		if (one.id === null) {
			if (oneFill.status === 'failed') return oneFill;
			if (oneFill.status === 'none') {
				if (search !== null) return { status: 'noMatch' };
				return { status: band === null ? 'notFound' : 'noLength' };
			}
			return { status: 'loading' };
		}
		const read = one.type === 'quote' ? quoteRead : passageRead;
		if (read.isError && !read.isFetching) {
			if (isNotFound(read.error)) return { status: 'notFound' };
			return { status: 'failed', retry: () => void read.refetch() };
		}
		// a passage of the other kind: no such prose passage, or no such poem
		if (passageData && !passage) return { status: 'notFound' };
		if (!oneTexts) return { status: 'loading' };
		return {
			status: 'ready',
			segments: oneTexts[0].segments,
			texts: oneTexts,
			next:
				one.type === 'quote'
					? { type: 'quote' }
					: { type: one.type, id: nextId },
		};
	}

	if (listed.status === 'failed') return listed;
	if (listed.status === 'notFound') return { status: 'notFound' };
	if (listed.status === 'loading' || !run) return { status: 'loading' };
	// the address's first article gives nothing to type: no such text
	if (ids.length > 0 && run.taken[0]?.id !== ids[0]) {
		return { status: 'notFound' };
	}
	if (fill.status === 'failed') return fill;
	if (fill.status === 'filling') return { status: 'loading' };
	// no article at all to type: none matches the search, or none at all
	if (run.segments.length === 0) {
		return { status: search === null ? 'notFound' : 'noMatch' };
	}

	return {
		status: 'ready',
		segments: run.segments,
		texts: run.taken,
		next: { type: 'article', ids: run.next.ids, from: run.next.from },
	};
}
