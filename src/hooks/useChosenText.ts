import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

import { PRACTICE_TEXTS } from '@/constants/practiceTexts';
import { useLanguage } from '@/hooks/useLanguage';
import type { Language } from '@/i18n/types';
import { IN_PAGE_NAVIGATION } from '@/utils/a11y/inPageNavigation';
import { readSeen, writeSeen } from '@/utils/storage/seenTexts';
import { addSeen, pickUnseen } from '@/utils/typing/pickText';
import { matchesSearch } from '@/utils/typing/textSearch';
import {
	type ChosenRequest,
	drillQuery,
	FIRST_DRILL_LESSON,
	practiceQuery,
	type TextRequest,
} from '@/utils/typing/typingQuery';

/** Every Practice text's number. */
const PRACTICE_IDS = PRACTICE_TEXTS.map(({ id }) => id);

/** A Practice text picked for one entry of the history. */
interface Pick {
	/** The entry's `location.key`. */
	key: string;
	/** The text's number; `null` when none holds the search. */
	id: number | null;
}

/**
 * Picks a Practice text this tab hasn't shown (`pickUnseen`), among those
 * holding the search when there is one (`matchesSearch`, in the page's
 * language; plan 11g-3b).
 *
 * @param search - The address's search, or `null`.
 * @param language - The page's language.
 * @returns The text's number, or `null` when none holds the search.
 */
function pickPractice(
	search: string | null,
	language: Language
): number | null {
	const ids =
		search === null
			? PRACTICE_IDS
			: PRACTICE_TEXTS.filter(({ segments }) =>
					matchesSearch(segments[language], search, language)
				).map(({ id }) => id);
	return ids.length > 0 ? pickUnseen(ids, readSeen().practice) : null;
}

/**
 * The text the typing page shows for its address's request (plan 11g).
 * When the address names no Practice text (a bare `/`, or Next's
 * `?kind=practice`), it picks one this tab hasn't shown, at random (owner,
 * 11g: "a random one you haven't seen"), and writes its number into the
 * address, so a reload, Back or a shared link gives the same text. The
 * address is rewritten in place (a REPLACE, so Back skips the bare one)
 * and marked as the page's own (`IN_PAGE_NAVIGATION`): focus, scroll and
 * the language line stay as they are. Every Practice text shown is
 * remembered in the tab (`addSeen`), by pick or by address. Anything else
 * is left as asked.
 *
 * The pick is made while rendering, so the text is on screen at once (no
 * frame without it), and kept in state for the entry it was made for
 * (adjusting state while rendering): Strict Mode's second render, or any
 * later one, shows the same text, and the address gets that one. A new
 * entry with no number (Next) gets a new pick.
 *
 * With a search in the address (plan 11g-3b), the pick is among the texts
 * holding it, in the page's language, and the search stays in the address
 * written; with none holding it, `noMatch` (the address left as it is).
 *
 * A drill naming no lesson (Drills chosen) is lesson 1 (owner, 12.5e: 2a),
 * written into the address the same way, a random test's length and seed
 * kept; nothing is picked or remembered: the lessons go in order.
 *
 * @param request - What the address asks for (`readTextRequest`).
 * @param search - The address's search (`readSearch`), or `null`.
 * @returns The request with its text chosen, e.g. `{ type: 'practice', id: 7 }`.
 */
export function useChosenText(
	request: TextRequest,
	search: string | null
): ChosenRequest {
	const location = useLocation();
	const navigate = useNavigate();
	const language = useLanguage();
	const [pick, setPick] = useState<Pick | null>(null);

	let chosen: ChosenRequest;
	let pickedId: number | null = null;
	// lesson 1's address, for a drill naming no lesson (a string, so the
	// effect below runs once for it, not for each render's new request)
	let firstLesson: string | null = null;
	if (request.type === 'drill') {
		if (request.id === null) {
			chosen = { ...request, id: FIRST_DRILL_LESSON };
			firstLesson = drillQuery(FIRST_DRILL_LESSON, request.test);
		} else {
			chosen = { ...request, id: request.id };
		}
	} else if (request.type !== 'practice') {
		chosen = request;
	} else if (request.id !== null) {
		chosen = { type: 'practice', id: request.id };
	} else {
		// one pick per entry: kept for it, a new one for a new entry
		const current =
			pick?.key === location.key
				? pick
				: { key: location.key, id: pickPractice(search, language) };
		if (current !== pick) setPick(current);
		if (current.id === null) {
			chosen = { type: 'noMatch', kind: 'practice' };
		} else {
			chosen = { type: 'practice', id: current.id };
			pickedId = current.id;
		}
	}
	const practiceId = chosen.type === 'practice' ? chosen.id : null;

	// the pick goes into the address, in place, as the page's own change,
	// the search kept
	useEffect(() => {
		if (pickedId === null) return;
		navigate(
			{ search: practiceQuery(pickedId, search), hash: location.hash },
			{ replace: true, state: IN_PAGE_NAVIGATION }
		);
	}, [pickedId, search, navigate, location.hash]);

	// lesson 1 goes into the address the same way (12.5e)
	useEffect(() => {
		if (firstLesson === null) return;
		navigate(
			{ search: firstLesson, hash: location.hash },
			{ replace: true, state: IN_PAGE_NAVIGATION }
		);
	}, [firstLesson, navigate, location.hash]);

	// each Practice text shown is seen, once per text
	useEffect(() => {
		if (practiceId === null || !PRACTICE_IDS.includes(practiceId)) return;
		const seen = readSeen();
		writeSeen({
			...seen,
			practice: addSeen(seen.practice, practiceId, PRACTICE_IDS.length),
		});
	}, [practiceId]);

	return chosen;
}
