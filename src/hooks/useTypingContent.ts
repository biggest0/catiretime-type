import { skipToken } from '@reduxjs/toolkit/query/react';
import { useMemo } from 'react';

import { PRACTICE_TEXTS } from '@/constants/practiceTexts';
import { useLanguage } from '@/hooks/useLanguage';
import { mapArticleDetailToTypingText } from '@/mappers/typingTextMapper';
import { useGetArticleDetailQuery } from '@/store/api/articleEndpoints';
import type { ParagraphCount } from '@/types/localStorageTypes';
import type { TextSegment, TypingText } from '@/types/typingTypes';
import { paragraphRun } from '@/utils/typing/paragraphRun';
import type { ChosenRequest } from '@/utils/typing/typingQuery';

/**
 * What Next goes to after a run (plan 11e, 11g): the article's next
 * paragraphs, or a Practice text not seen yet (on a Practice text, and
 * once an article is done; random articles take that over in 11g-2).
 */
export type NextText =
	{ type: 'article'; id: string; from: number } | { type: 'practice' };

/** What the typing page has to show in the text's place (plan 11d). */
export type TypingContent =
	/** A text to type: its segments, the article it is (if one), what's next. */
	| {
			status: 'ready';
			segments: readonly TextSegment[];
			text: TypingText | null;
			next: NextText;
	  }
	/** An article on its way. */
	| { status: 'loading' }
	/** No such article, or one with nothing to type. */
	| { status: 'notFound' }
	/** The request failed; `retry` asks again. */
	| { status: 'failed'; retry: () => void };

/** How much to type, beyond what the address says (plan 11e). */
export interface TypingContentOptions {
	/** How many of an article's paragraphs a run takes (the setting). */
	paragraphs: ParagraphCount;
}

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
 * The text the typing page's address asks for (plan 11d, 11e, 11g), in
 * the page's language: a Practice text at once, by its number (one that is
 * none is "not found"), or a run of an article's paragraphs (`paragraphs`
 * of them from the address's `from`), loaded by its id
 * (`getArticleDetail`, skipped for anything else, so a hook is called the
 * same way every render), with what Next goes to. The run's
 * text is made once per answer, start and count (`useMemo`): the run
 * starts again on a new array, so the same text must be the same array at
 * every render.
 *
 * `currentData`, not `data`: after a language switch, `data` would still
 * hold the old language's article while the new one loads, and a run
 * would start on it; this way the page says it's loading. A 404 is "not
 * found", as is an article with no paragraphs (nothing to type).
 *
 * @param request - What the address asks for, its text chosen (`useChosenText`).
 * @param options - The paragraphs a run takes.
 * @returns What to show, e.g. `{ status: 'ready', segments, text, next }`.
 */
export function useTypingContent(
	request: ChosenRequest,
	{ paragraphs }: TypingContentOptions
): TypingContent {
	const language = useLanguage();
	const articleId = request.type === 'article' ? request.id : null;
	const from = request.type === 'article' ? request.from : 1;
	const { currentData, isFetching, isError, error, refetch } =
		useGetArticleDetailQuery(
			articleId ? { id: articleId, lang: language } : skipToken
		);
	const text = useMemo(
		() => (currentData ? mapArticleDetailToTypingText(currentData) : null),
		[currentData]
	);
	const run = useMemo(
		() => (text ? paragraphRun(text.segments, from, paragraphs) : null),
		[text, from, paragraphs]
	);

	if (request.type === 'practice') {
		const practice = PRACTICE_TEXTS.find(({ id }) => id === request.id);
		if (!practice) return { status: 'notFound' };
		return {
			status: 'ready',
			segments: practice.segments[language],
			text: null,
			next: { type: 'practice' },
		};
	}
	if (request.type === 'notFound') return { status: 'notFound' };

	if (text && run) {
		if (run.segments.length === 0) return { status: 'notFound' };
		return {
			status: 'ready',
			segments: run.segments,
			text,
			next:
				run.nextFrom === null
					? { type: 'practice' }
					: { type: 'article', id: text.id, from: run.nextFrom },
		};
	}
	if (!isFetching && isError) {
		return isNotFound(error)
			? { status: 'notFound' }
			: { status: 'failed', retry: refetch };
	}
	return { status: 'loading' };
}
