import { skipToken } from '@reduxjs/toolkit/query/react';
import { useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { useLocation, useNavigate } from 'react-router-dom';

import { isNoMatch } from '@/hooks/useArticleFill';
import { useLanguage } from '@/hooks/useLanguage';
import {
	passageEndpoints,
	useGetRandomPassagesQuery,
} from '@/store/api/passageEndpoints';
import {
	quoteEndpoints,
	useGetRandomQuotesQuery,
} from '@/store/api/quoteEndpoints';
import { IN_PAGE_NAVIGATION } from '@/utils/a11y/inPageNavigation';
import type { LengthBand } from '@/types/contentTypes';
import { readSeen, writeSeen } from '@/utils/storage/seenTexts';
import {
	addSeenIds,
	type ExcludeLevel,
	nextExcludeLevel,
	randomExclude,
} from '@/utils/typing/pickText';
import {
	type PassageKind,
	passageQuery,
	quoteQuery,
} from '@/utils/typing/typingQuery';

/** The kinds typed one text a run, by its id (plan 12.5b, 12.5c). */
export type OneTextKind = 'quote' | PassageKind;

/** What a quote's, a prose passage's or a poem's address asks of the fill. */
export interface TextPick {
	/** The kind: Quotes, Prose or Poems. */
	kind: OneTextKind;
	/** The address's text, or `null`: a random one to write in. */
	id: string | null;
	/** The search a random one must match, or `null`. */
	search: string | null;
	/** The length a random one must have (plan 12.5d), or `null` for any. */
	lengthBand: LengthBand | null;
}

/** Where the fill is (plan 12.5b). */
export type TextFill =
	/** Nothing to ask: the address names its text. */
	| { status: 'done' }
	/** A random text asked for, or on its way into the address. */
	| { status: 'filling' }
	/**
	 * No text of the kind at all: none in this language, or none matching
	 * the search.
	 */
	| { status: 'none' }
	/** The request failed; `retry` asks again. */
	| { status: 'failed'; retry: () => void };

/** One history entry's request for a random text. */
interface Ask {
	/** The entry's `location.key`. */
	key: string;
	/** The kind asked for: its own memory, its own route. */
	kind: OneTextKind;
	/** The length asked for (12.5d): another is another request. */
	lengthBand: LengthBand | null;
	/** How many of the kind's seen texts it leaves out (`randomExclude`). */
	level: ExcludeLevel;
	/** The ids it leaves out, fixed when it's made: a new list asks again. */
	exclude: string[];
	/** No text left at any level: there's none to give. */
	exhausted: boolean;
}

const DONE: TextFill = { status: 'done' };
const FILLING: TextFill = { status: 'filling' };
const NONE: TextFill = { status: 'none' };

/** A run of one text lists no other to leave out: only the seen ones. */
const NONE_LISTED: readonly string[] = [];

/**
 * Finds a random quote, prose passage or poem for an address that names
 * none (plan 12.5b, 12.5c: `/?kind=poem`, the kind chosen, New Text, Next),
 * as the articles' fill does (`useArticleFill`, 11g-2): asks the backend
 * for one this tab hasn't shown (`randomExclude` on the kind's own memory,
 * the latest first), in the page's language and matching the search (a
 * passage of the kind's form: `form`), of the length chosen if one is
 * (12.5d), then writes its id into the
 * address, in place (a REPLACE, the page's own: `IN_PAGE_NAVIGATION`), so
 * a reload, Back or a shared link gives the same text. It goes where the
 * page reads the kind by id first (`upsertQueryEntries`: `getQuote`,
 * `getPassage`), so no second request is made.
 *
 * One request per history entry, made while rendering and kept for it, as
 * the articles' fill. When none is left (`NO_MATCH`), it asks again
 * leaving out fewer: a new round of the kind (only the last one shown left
 * out, the tab forgetting the kind's others; the other kinds' memory
 * stays), then none left out; with none at all, it says so (`none`). With
 * a search or a length, "none left" may be no match, or none of that
 * length, at all, so the tab forgets nothing; a new length on the same
 * entry (Any Length) asks again from the start. Every text shown, by the
 * address or picked, is remembered under its kind (`addSeenIds`).
 *
 * Both random routes are called every render, the one not asked skipped
 * (`skipToken`, which sends nothing): a hook is called the same way every
 * render, whatever the kind. Not the articles' fill: a run of articles
 * lists several and counts their paragraphs (owner, 12.5c: the passages
 * need what the quotes do).
 *
 * A quote or a passage is in one language (owner, 12.5b: 1a): the
 * address's stays through a language switch, and only a random one is
 * asked for in the page's.
 *
 * @param request - What the address asks for; `null` when it isn't a
 *   quote, a prose passage or a poem.
 * @returns Where the fill is, e.g. `{ status: 'filling' }`.
 */
export function useTextFill(request: TextPick | null): TextFill {
	const location = useLocation();
	const navigate = useNavigate();
	const dispatch = useDispatch();
	const language = useLanguage();
	const [ask, setAsk] = useState<Ask | null>(null);

	// an address with no text: a random one to write in
	const wanted = request !== null && request.id === null ? request : null;

	// one request per entry: kept for it, a new one for a new entry
	let current: Ask | null = null;
	if (wanted) {
		current =
			ask?.key === location.key &&
			ask.kind === wanted.kind &&
			ask.lengthBand === wanted.lengthBand
				? ask
				: {
						key: location.key,
						kind: wanted.kind,
						lengthBand: wanted.lengthBand,
						level: 0,
						exclude: randomExclude(NONE_LISTED, readSeen()[wanted.kind], 0),
						exhausted: false,
					};
		if (current !== ask) setAsk(current);
	}
	const asking = wanted && current && !current.exhausted ? current : null;
	const args =
		wanted && asking
			? {
					count: 1,
					exclude: asking.exclude,
					lang: language,
					q: wanted.search ?? undefined,
					lengthBand: wanted.lengthBand ?? undefined,
					entry: asking.key,
				}
			: null;
	// the kind's route: the other one skipped
	const quotes = useGetRandomQuotesQuery(
		args && wanted?.kind === 'quote' ? args : skipToken
	);
	const passages = useGetRandomPassagesQuery(
		args && wanted && wanted.kind !== 'quote'
			? { ...args, form: wanted.kind }
			: skipToken
	);
	const { error, isFetching, refetch } =
		wanted?.kind === 'quote' ? quotes : passages;
	const quote =
		args && wanted?.kind === 'quote' ? quotes.currentData?.[0] : undefined;
	const passage =
		args && wanted && wanted.kind !== 'quote'
			? passages.currentData?.[0]
			: undefined;
	let filled: string | null = null;
	if (wanted && quote) filled = quoteQuery(quote.id, wanted.search);
	if (wanted && wanted.kind !== 'quote' && passage) {
		filled = passageQuery(wanted.kind, passage.id, wanted.search);
	}

	// once this entry's request has answered "none left" (never one made
	// this render): leave out fewer, or there's none to give
	if (wanted && asking && asking === ask && !isFetching && isNoMatch(error)) {
		const seen = readSeen()[asking.kind];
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

	// the text that came goes where the page reads it by id, then into the
	// address, in place, as the page's own change
	useEffect(() => {
		if (filled === null) return;
		if (quote) {
			dispatch(
				quoteEndpoints.util.upsertQueryEntries([
					{ endpointName: 'getQuote' as const, arg: quote.id, value: quote },
				])
			);
		}
		if (passage) {
			dispatch(
				passageEndpoints.util.upsertQueryEntries([
					{
						endpointName: 'getPassage' as const,
						arg: passage.id,
						value: passage,
					},
				])
			);
		}
		navigate(
			{ search: filled, hash: location.hash },
			{ replace: true, state: IN_PAGE_NAVIGATION }
		);
	}, [filled, quote, passage, dispatch, navigate, location.hash]);

	// a new round: the tab forgets all the kind's texts shown but the last
	// (not for a search or a length: its "none left" may be no match, or
	// none of that length, at all)
	const renewed =
		asking?.level === 1 && wanted?.search === null && wanted.lengthBand === null
			? asking
			: null;
	const newRound = renewed?.key ?? null;
	const roundKind = renewed?.kind ?? null;
	useEffect(() => {
		if (newRound === null || roundKind === null) return;
		const seen = readSeen();
		writeSeen({ ...seen, [roundKind]: seen[roundKind].slice(-1) });
	}, [newRound, roundKind]);

	// a text shown is seen, under its kind, once per text
	const shown = request?.id ?? null;
	const shownKind = shown === null ? null : (request?.kind ?? null);
	useEffect(() => {
		if (shown === null || shownKind === null) return;
		const seen = readSeen();
		writeSeen({ ...seen, [shownKind]: addSeenIds(seen[shownKind], [shown]) });
	}, [shown, shownKind]);

	if (wanted === null) return DONE;
	if (asking === null) return NONE;
	if (error && !isFetching && !isNoMatch(error)) {
		return { status: 'failed', retry: () => void refetch() };
	}
	return FILLING;
}
