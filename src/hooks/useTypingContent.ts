import { skipToken } from '@reduxjs/toolkit/query/react';
import { useMemo } from 'react';

import { SAMPLE_TEXTS } from '@/constants/sampleText';
import { useLanguage } from '@/hooks/useLanguage';
import { mapArticleDetailToTypingText } from '@/mappers/typingTextMapper';
import { useGetArticleDetailQuery } from '@/store/api/articleEndpoints';
import type { ParagraphCount } from '@/types/localStorageTypes';
import type { TextSegment, TypingText } from '@/types/typingTypes';
import { paragraphRun } from '@/utils/typing/paragraphRun';
import type { TextRequest } from '@/utils/typing/typingQuery';

/**
 * What Next goes to after a run (plan 11e): the article's next paragraphs,
 * the backup texts once it's done (at `/`), or, on a backup text, the
 * other one (they loop; owner, 11e). The random articles take over from
 * the backup texts in 11g.
 */
export type NextText =
	| { type: 'article'; id: string; from: number }
	| { type: 'backup' }
	| { type: 'otherBackup' };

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
	/** Which backup text, counted from 0; past the last, the first again. */
	backup: number;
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
 * The text the typing page's address asks for (plan 11d, 11e), in the
 * page's language: a backup text at once, or a run of an article's
 * paragraphs (`paragraphs` of them from the address's `from`), loaded by
 * its id (`getArticleDetail`, skipped for anything else, so a hook is
 * called the same way every render), with what Next goes to. The run's
 * text is made once per answer, start and count (`useMemo`): the run
 * starts again on a new array, so the same text must be the same array at
 * every render.
 *
 * `currentData`, not `data`: after a language switch, `data` would still
 * hold the old language's article while the new one loads, and a run
 * would start on it; this way the page says it's loading. A 404 is "not
 * found", as is an article with no paragraphs (nothing to type).
 *
 * @param request - What the address asks for (`readTextRequest`).
 * @param options - The paragraphs a run takes, and which backup text.
 * @returns What to show, e.g. `{ status: 'ready', segments, text, next }`.
 */
export function useTypingContent(
	request: TextRequest,
	{ paragraphs, backup }: TypingContentOptions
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

	if (request.type === 'sample') {
		const texts = SAMPLE_TEXTS[language];
		return {
			status: 'ready',
			segments: texts[backup % texts.length],
			text: null,
			next: { type: 'otherBackup' },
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
					? { type: 'backup' }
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
