import { skipToken } from '@reduxjs/toolkit/query/react';
import { useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { useLocation, useNavigate } from 'react-router-dom';

import { isNoMatch } from '@/hooks/useArticleFill';
import { useLanguage } from '@/hooks/useLanguage';
import {
	quoteEndpoints,
	useGetRandomQuotesQuery,
} from '@/store/api/quoteEndpoints';
import { IN_PAGE_NAVIGATION } from '@/utils/a11y/inPageNavigation';
import { readSeen, writeSeen } from '@/utils/storage/seenTexts';
import {
	addSeenIds,
	type ExcludeLevel,
	nextExcludeLevel,
	randomExclude,
} from '@/utils/typing/pickText';
import { quoteQuery } from '@/utils/typing/typingQuery';

/** What a quote's address asks of the fill (plan 12.5b). */
export interface QuotePick {
	/** The address's quote, or `null`: a random one to write in. */
	id: string | null;
	/** The search a random one must match, or `null`. */
	search: string | null;
}

/** Where the fill is (plan 12.5b). */
export type QuoteFill =
	/** Nothing to ask: the address names its quote. */
	| { status: 'done' }
	/** A random quote asked for, or on its way into the address. */
	| { status: 'filling' }
	/** No quote at all: none in this language, or none matching the search. */
	| { status: 'none' }
	/** The request failed; `retry` asks again. */
	| { status: 'failed'; retry: () => void };

/** One history entry's request for a random quote. */
interface Ask {
	/** The entry's `location.key`. */
	key: string;
	/** How many of the seen quotes it leaves out (`randomExclude`). */
	level: ExcludeLevel;
	/** The ids it leaves out, fixed when it's made: a new list asks again. */
	exclude: string[];
	/** No quote left at any level: there's none to give. */
	exhausted: boolean;
}

const DONE: QuoteFill = { status: 'done' };
const FILLING: QuoteFill = { status: 'filling' };
const NONE: QuoteFill = { status: 'none' };

/** A quote run lists no other text to leave out: only the seen ones. */
const NONE_LISTED: readonly string[] = [];

/**
 * Finds a random quote for an address that names none (plan 12.5b:
 * `/?kind=quote`, the kind chosen, New Text, Next), as the articles' fill
 * does (`useArticleFill`, 11g-2): asks the backend for one this tab hasn't
 * shown (`randomExclude`, the latest first), in the page's language and
 * matching the search, then writes its id into the address, in place (a
 * REPLACE, the page's own: `IN_PAGE_NAVIGATION`), so a reload, Back or a
 * shared link gives the same quote. It goes where the page reads a quote
 * by id first (`upsertQueryEntries`), so no second request is made.
 *
 * One request per history entry, made while rendering and kept for it, as
 * the articles' fill. When none is left (`NO_MATCH`), it asks again
 * leaving out fewer: a new round (only the last one shown left out, the
 * tab forgetting the others), then none left out; with none at all, it
 * says so (`none`). With a search, "none left" may be no match at all, so
 * the tab forgets nothing. Every quote shown, by the address or picked,
 * is remembered (`addSeenIds`).
 *
 * A quote is in one language (owner, 12.5b: 1a): the address's stays
 * through a language switch, and only a random one is asked for in the
 * page's.
 *
 * @param request - What the address asks for; `null` when it isn't a
 *   quote.
 * @returns Where the fill is, e.g. `{ status: 'filling' }`.
 */
export function useQuoteFill(request: QuotePick | null): QuoteFill {
	const location = useLocation();
	const navigate = useNavigate();
	const dispatch = useDispatch();
	const language = useLanguage();
	const [ask, setAsk] = useState<Ask | null>(null);

	// an address with no quote: a random one to write in
	const wanted = request !== null && request.id === null ? request : null;

	// one request per entry: kept for it, a new one for a new entry
	let current: Ask | null = null;
	if (wanted) {
		current =
			ask?.key === location.key
				? ask
				: {
						key: location.key,
						level: 0,
						exclude: randomExclude(NONE_LISTED, readSeen().quote, 0),
						exhausted: false,
					};
		if (current !== ask) setAsk(current);
	}
	const asking = wanted && current && !current.exhausted ? current : null;
	const { currentData, error, isFetching, refetch } = useGetRandomQuotesQuery(
		wanted && asking
			? {
					count: 1,
					exclude: asking.exclude,
					lang: language,
					q: wanted.search ?? undefined,
					entry: asking.key,
				}
			: skipToken
	);
	const quote = wanted && asking ? currentData?.[0] : undefined;
	const filled = wanted && quote ? quoteQuery(quote.id, wanted.search) : null;

	// once this entry's request has answered "none left" (never one made
	// this render): leave out fewer, or there's none to give
	if (wanted && asking && asking === ask && !isFetching && isNoMatch(error)) {
		const seen = readSeen().quote;
		const level = nextExcludeLevel(NONE_LISTED, seen, asking.level);
		setAsk(
			level === null
				? { ...asking, exhausted: true }
				: {
						...asking,
						level,
						exclude: randomExclude(NONE_LISTED, seen, level),
					}
		);
	}

	// the quote that came goes where the page reads it by id, then into the
	// address, in place, as the page's own change
	useEffect(() => {
		if (filled === null || !quote) return;
		dispatch(
			quoteEndpoints.util.upsertQueryEntries([
				{ endpointName: 'getQuote' as const, arg: quote.id, value: quote },
			])
		);
		navigate(
			{ search: filled, hash: location.hash },
			{ replace: true, state: IN_PAGE_NAVIGATION }
		);
	}, [filled, quote, dispatch, navigate, location.hash]);

	// a new round: the tab forgets all the quotes shown but the last (not
	// for a search: its "none left" may be no match at all)
	const newRound =
		asking?.level === 1 && wanted?.search === null ? asking.key : null;
	useEffect(() => {
		if (newRound === null) return;
		const seen = readSeen();
		writeSeen({ ...seen, quote: seen.quote.slice(-1) });
	}, [newRound]);

	// a quote shown is seen, once per quote
	const shown = request?.id ?? null;
	useEffect(() => {
		if (shown === null) return;
		const seen = readSeen();
		writeSeen({ ...seen, quote: addSeenIds(seen.quote, [shown]) });
	}, [shown]);

	if (wanted === null) return DONE;
	if (asking === null) return NONE;
	if (error && !isFetching && !isNoMatch(error)) {
		return { status: 'failed', retry: () => void refetch() };
	}
	return FILLING;
}
