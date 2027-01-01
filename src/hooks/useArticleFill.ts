import { skipToken } from '@reduxjs/toolkit/query/react';
import { useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { useLocation, useNavigate } from 'react-router-dom';

import { useLanguage } from '@/hooks/useLanguage';
import {
	articleEndpoints,
	useGetRandomArticlesQuery,
} from '@/store/api/articleEndpoints';
import type { ArticleDetail } from '@/types/articleTypes';
import { IN_PAGE_NAVIGATION } from '@/utils/a11y/inPageNavigation';
import { readSeen, writeSeen } from '@/utils/storage/seenTexts';
import {
	addSeenIds,
	type ExcludeLevel,
	nextExcludeLevel,
	randomExclude,
} from '@/utils/typing/pickText';
import { articleQuery, MAX_RUN_ARTICLES } from '@/utils/typing/typingQuery';

/** What a run of articles asks of the fill (`paragraphRun`'s answer). */
export interface FillRequest {
	/** The address's articles, in order. */
	ids: readonly string[];
	/** The paragraph the run starts from in the first. */
	from: number;
	/** The paragraphs they can't give: random articles fill them. */
	missing: number;
	/** The articles the run takes paragraphs from, remembered once it's whole. */
	taken: readonly string[];
	/** The search the random ones must match (11g-3b), or `null`. */
	search: string | null;
}

/** Where the fill is (plan 11g-2). */
export type ArticleFill =
	/** Nothing to ask: the run is whole, or no other article can fill it. */
	| { status: 'done' }
	/** Random articles asked for, or on their way into the address. */
	| { status: 'filling' }
	/** The request failed; `retry` asks again. */
	| { status: 'failed'; retry: () => void };

/** One history entry's request for random articles. */
interface Ask {
	/** The entry's `location.key`. */
	key: string;
	/** How many of the seen articles it leaves out (`randomExclude`). */
	level: ExcludeLevel;
	/** The ids it leaves out, fixed when it's made: a new list asks again. */
	exclude: string[];
	/** No other article at all: the run is typed as it is. */
	exhausted: boolean;
}

const DONE: ArticleFill = { status: 'done' };
const FILLING: ArticleFill = { status: 'filling' };

/**
 * Whether a failed request's answer was the backend's "none left" (a 404
 * with the code `NO_MATCH`): every random route's (handoff §20, §22), so
 * the quotes' fill reads it too (12.5b).
 *
 * @param error - RTK Query's error.
 * @returns `true` for `{ status: 404, data: { code: 'NO_MATCH' } }`.
 */
export function isNoMatch(error: unknown): boolean {
	if (typeof error !== 'object' || error === null) return false;
	if (!('status' in error) || error.status !== 404) return false;
	if (!('data' in error)) return false;
	const { data } = error;
	return (
		typeof data === 'object' &&
		data !== null &&
		'code' in data &&
		data.code === 'NO_MATCH'
	);
}

/**
 * The random articles that fill a run: in the answer's order, those with a
 * paragraph and not listed already, until they give what's missing or the
 * address would list more than a run can take (`MAX_RUN_ARTICLES`).
 *
 * @param answer - The random articles the backend sent.
 * @param listed - The address's articles.
 * @param missing - The paragraphs to fill.
 * @returns The ones to add, e.g. two articles of two paragraphs for 3.
 */
function takeArticles(
	answer: readonly ArticleDetail[],
	listed: readonly string[],
	missing: number
): ArticleDetail[] {
	const taken: ArticleDetail[] = [];
	let given = 0;
	for (const article of answer) {
		const full = listed.length + taken.length >= MAX_RUN_ARTICLES;
		if (given >= missing || full) break;
		if (article.paragraphs.length === 0 || listed.includes(article.id)) {
			continue;
		}
		taken.push(article);
		given += article.paragraphs.length;
	}
	return taken;
}

/**
 * Fills a run of articles from random ones (plan 11g-2): when the
 * address's articles can't give all the paragraphs the run takes (none
 * listed, `/?kind=article`, or a run past an article's end), it asks the
 * backend for random articles this tab hasn't shown (`randomExclude`), then
 * writes their ids into the address, so a reload, Back or a shared link
 * gives the same run, and the run is read from the address alone. The
 * address is rewritten in place (a REPLACE, so Back skips the one before)
 * and marked as the page's own (`IN_PAGE_NAVIGATION`): focus, scroll and
 * the language line stay. The articles that came are put where the page
 * reads articles by id first (`upsertQueryEntries`), so no second request
 * is made for them.
 *
 * One request per history entry, made while rendering and kept for it
 * (adjusting state while rendering, as `useChosenText`'s pick): a render,
 * or Strict Mode, never asks again. A short answer (the backend drops an
 * article without its text) is written in, and the new entry asks for
 * the rest. When none is left (`NO_MATCH`), it asks again leaving out
 * fewer, as `pickUnseen` does: a new round (only the last one shown left
 * out, and the tab forgets the others), then only the run's own; with no
 * other article at all, the run is typed as it is (owner, 11e: 3a). Every
 * article of a whole run is remembered (`addSeenIds`).
 *
 * With a search (plan 11g-3b), the random ones must match it (`q`), and the
 * search stays in the address written. "None left" then may mean no match
 * at all, so leaving out fewer starts no new round: the tab forgets nothing
 * for a search that finds nothing.
 *
 * @param run - What the run asks for; `null` when it isn't a run of
 *   articles, or they aren't loaded yet.
 * @returns Where the fill is, e.g. `{ status: 'filling' }`.
 */
export function useArticleFill(run: FillRequest | null): ArticleFill {
	const location = useLocation();
	const navigate = useNavigate();
	const dispatch = useDispatch();
	const language = useLanguage();
	const [ask, setAsk] = useState<Ask | null>(null);

	// a run missing paragraphs, with room in the address for more articles
	const wanted =
		run !== null && run.missing > 0 && run.ids.length < MAX_RUN_ARTICLES
			? run
			: null;

	// one request per entry: kept for it, a new one for a new entry
	let current: Ask | null = null;
	if (wanted) {
		current =
			ask?.key === location.key
				? ask
				: {
						key: location.key,
						level: 0,
						exclude: randomExclude(wanted.ids, readSeen().article, 0),
						exhausted: false,
					};
		if (current !== ask) setAsk(current);
	}
	const asking = wanted && current && !current.exhausted ? current : null;
	const { currentData, error, isFetching, refetch } = useGetRandomArticlesQuery(
		wanted && asking
			? {
					count: wanted.missing,
					exclude: asking.exclude,
					lang: language,
					q: wanted.search ?? undefined,
					entry: asking.key,
				}
			: skipToken
	);

	// the articles that fill the run, and the address that lists them
	const fill =
		wanted && asking && currentData
			? takeArticles(currentData, wanted.ids, wanted.missing)
			: null;
	const filled =
		wanted && fill && fill.length > 0
			? articleQuery(
					[...wanted.ids, ...fill.map(({ id }) => id)],
					wanted.from,
					wanted.search
				)
			: null;

	// once this entry's request has answered (never one made this render)
	if (wanted && asking && asking === ask) {
		if (!isFetching && isNoMatch(error)) {
			// none left: leave out fewer, or type the run as it is
			const seen = readSeen().article;
			const level = nextExcludeLevel(wanted.ids, seen, asking.level);
			setAsk(
				level === null
					? { ...asking, exhausted: true }
					: {
							...asking,
							level,
							exclude: randomExclude(wanted.ids, seen, level),
						}
			);
		} else if (fill && fill.length === 0) {
			// only articles without a paragraph came: type the run as it is
			setAsk({ ...asking, exhausted: true });
		}
	}

	// the articles that came go where the page reads them by id, then into
	// the address, in place, as the page's own change
	useEffect(() => {
		if (filled === null || !currentData) return;
		dispatch(
			articleEndpoints.util.upsertQueryEntries(
				currentData.map((article) => ({
					endpointName: 'getArticleDetail' as const,
					arg: { id: article.id, lang: language },
					value: article,
				}))
			)
		);
		navigate(
			{ search: filled, hash: location.hash },
			{ replace: true, state: IN_PAGE_NAVIGATION }
		);
	}, [filled, currentData, language, dispatch, navigate, location.hash]);

	// a new round: the tab forgets all the articles shown but the last (not
	// for a search: its "none left" may be no match at all)
	const newRound =
		asking?.level === 1 && wanted?.search === null ? asking.key : null;
	useEffect(() => {
		if (newRound === null) return;
		const seen = readSeen();
		writeSeen({ ...seen, article: seen.article.slice(-1) });
	}, [newRound]);

	// a whole run's articles are seen, once per run
	const whole = run !== null && asking === null;
	const remembered = whole && run.taken.length > 0 ? run.taken.join(',') : null;
	useEffect(() => {
		if (remembered === null) return;
		const seen = readSeen();
		writeSeen({
			...seen,
			article: addSeenIds(seen.article, remembered.split(',')),
		});
	}, [remembered]);

	if (asking === null) return DONE;
	if (error && !isFetching && !isNoMatch(error)) {
		return { status: 'failed', retry: () => void refetch() };
	}
	return FILLING;
}
