import { skipToken } from '@reduxjs/toolkit/query/react';
import { useMemo } from 'react';

import { SAMPLE_TEXTS } from '@/constants/sampleText';
import { useLanguage } from '@/hooks/useLanguage';
import { mapArticleDetailToTypingText } from '@/mappers/typingTextMapper';
import { useGetArticleDetailQuery } from '@/store/api/articleEndpoints';
import type { TextSegment, TypingText } from '@/types/typingTypes';
import type { TextRequest } from '@/utils/typing/typingQuery';

/** What the typing page has to show in the text's place (plan 11d). */
export type TypingContent =
	/** A text to type: its segments, and the article it is, if one. */
	| {
			status: 'ready';
			segments: readonly TextSegment[];
			text: TypingText | null;
	  }
	/** An article on its way. */
	| { status: 'loading' }
	/** No such article, or one with nothing to type. */
	| { status: 'notFound' }
	/** The request failed; `retry` asks again. */
	| { status: 'failed'; retry: () => void };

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
 * The text the typing page's address asks for (plan 11d), in the page's
 * language: the sample text at once, or an article loaded by its id
 * (`getArticleDetail`, skipped for anything else, so a hook is called the
 * same way every render). The article's text is made once per answer
 * (`useMemo`): the run starts again on a new array, so the same text must
 * be the same array at every render.
 *
 * `currentData`, not `data`: after a language switch, `data` would still
 * hold the old language's article while the new one loads, and a run
 * would start on it; this way the page says it's loading. A 404 is "not
 * found", as is an article with no paragraphs (nothing to type).
 *
 * @param request - What the address asks for (`readTextRequest`).
 * @returns What to show, e.g. `{ status: 'ready', segments, text }`.
 */
export function useTypingContent(request: TextRequest): TypingContent {
	const language = useLanguage();
	const articleId = request.type === 'article' ? request.id : null;
	const { currentData, isFetching, isError, error, refetch } =
		useGetArticleDetailQuery(
			articleId ? { id: articleId, lang: language } : skipToken
		);
	const text = useMemo(
		() => (currentData ? mapArticleDetailToTypingText(currentData) : null),
		[currentData]
	);

	if (request.type === 'sample') {
		return { status: 'ready', segments: SAMPLE_TEXTS[language][0], text: null };
	}
	if (request.type === 'notFound') return { status: 'notFound' };

	if (text) {
		return text.segments.length > 0
			? { status: 'ready', segments: text.segments, text }
			: { status: 'notFound' };
	}
	if (!isFetching && isError) {
		return isNotFound(error)
			? { status: 'notFound' }
			: { status: 'failed', retry: refetch };
	}
	return { status: 'loading' };
}
