import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

import { PRACTICE_TEXTS } from '@/constants/practiceTexts';
import { IN_PAGE_NAVIGATION } from '@/utils/a11y/inPageNavigation';
import { readSeen, writeSeen } from '@/utils/storage/seenTexts';
import { addSeen, pickUnseen } from '@/utils/typing/pickText';
import {
	type ChosenRequest,
	practiceQuery,
	type TextRequest,
} from '@/utils/typing/typingQuery';

/** Every Practice text's number. */
const PRACTICE_IDS = PRACTICE_TEXTS.map(({ id }) => id);

/** A Practice text picked for one entry of the history. */
interface Pick {
	/** The entry's `location.key`. */
	key: string;
	/** The text's number. */
	id: number;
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
 * @param request - What the address asks for (`readTextRequest`).
 * @returns The request with its text chosen, e.g. `{ type: 'practice', id: 7 }`.
 */
export function useChosenText(request: TextRequest): ChosenRequest {
	const location = useLocation();
	const navigate = useNavigate();
	const [pick, setPick] = useState<Pick | null>(null);

	let chosen: ChosenRequest;
	let pickedId: number | null = null;
	if (request.type !== 'practice') {
		chosen = request;
	} else if (request.id !== null) {
		chosen = { type: 'practice', id: request.id };
	} else {
		// one pick per entry: kept for it, a new one for a new entry
		const current =
			pick?.key === location.key
				? pick
				: {
						key: location.key,
						id: pickUnseen(PRACTICE_IDS, readSeen().practice),
					};
		if (current !== pick) setPick(current);
		chosen = { type: 'practice', id: current.id };
		pickedId = current.id;
	}
	const practiceId = chosen.type === 'practice' ? chosen.id : null;

	// the pick goes into the address, in place, as the page's own change
	useEffect(() => {
		if (pickedId === null) return;
		navigate(
			{ search: practiceQuery(pickedId), hash: location.hash },
			{ replace: true, state: IN_PAGE_NAVIGATION }
		);
	}, [pickedId, navigate, location.hash]);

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
