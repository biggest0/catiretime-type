import { TYPING_QUERY } from '@/constants/routes';
import { readQueryNumber } from '@/utils/queryNumber';

/**
 * An article's id: a lowercase UUID, as every article's is (53 of 53,
 * counted on 2026-12-25; plan 11b). Checked before asking, since
 * `encodeURIComponent` leaves `.` and `..` as steps of a path (K92).
 */
const ARTICLE_ID =
	/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/**
 * A Practice text's number in the address: 1 to 999, digits only, no
 * leading zero (plan 11g). Whether a text has it is the content's to say.
 */
const PRACTICE_ID = /^[1-9]\d{0,2}$/;

/** What the typing page's address asks to type (plan D21, 11d, 11g). */
export type TextRequest =
	/** A Practice text by its number, or `null`: one to pick (a bare address). */
	| { type: 'practice'; id: number | null }
	/** One article, by an id of the right shape, from paragraph `from` (1+). */
	| { type: 'article'; id: string; from: number }
	/** An id that can't be one of its kind's: "not found", asking nothing. */
	| { type: 'notFound'; kind: 'practice' | 'article' };

/**
 * A request with its text chosen (`useChosenText`): a Practice text always
 * by its number.
 */
export type ChosenRequest =
	Exclude<TextRequest, { type: 'practice' }> | { type: 'practice'; id: number };

/**
 * Reads what the typing page's query asks to type (`/?kind=practice&id=7`,
 * `/?kind=article&id=…`). A Practice text by its number; with none, one to
 * pick, as for a bare address and anything the page can't load yet (owner,
 * 11d: 4a; 11g): no kind, a kind that isn't one, a kind built in Phase 12,
 * or an article with no id (a random one comes with 11g-2). An id of the
 * wrong shape gives "not found" (owner, 11d: 2a), so no request is built
 * from it. An article's `from` is the paragraph the run starts from
 * (owner, 11e: 4a), the first when it names none.
 *
 * @param params - The address's query (`useSearchParams()`).
 * @returns What to type, e.g. `{ type: 'practice', id: 7 }` or
 *   `{ type: 'article', id: '0ca44d28-…', from: 2 }`.
 */
export function readTextRequest(params: URLSearchParams): TextRequest {
	const kind = params.get(TYPING_QUERY.KIND);
	const id = params.get(TYPING_QUERY.ID);

	if (kind === 'practice' && id) {
		return PRACTICE_ID.test(id)
			? { type: 'practice', id: Number(id) }
			: { type: 'notFound', kind: 'practice' };
	}
	if (kind === 'article' && id) {
		if (!ARTICLE_ID.test(id)) return { type: 'notFound', kind: 'article' };
		return {
			type: 'article',
			id,
			from: readQueryNumber(params.get(TYPING_QUERY.FROM)),
		};
	}
	return { type: 'practice', id: null };
}

/**
 * The typing page's query for an article (plan 11e: Next's address; Browse's
 * "Type this" next, 11f), as `readTextRequest` reads it back. The first
 * paragraph needs no `from`.
 *
 * @param id - The article's id.
 * @param from - The paragraph the run starts from (1 by default).
 * @returns The query, e.g. `'?kind=article&id=0ca44d28-…&from=2'`.
 */
export function articleQuery(id: string, from = 1): string {
	const params = new URLSearchParams({
		[TYPING_QUERY.KIND]: 'article',
		[TYPING_QUERY.ID]: id,
	});
	if (from > 1) params.set(TYPING_QUERY.FROM, String(from));
	return `?${params}`;
}

/**
 * The typing page's query for a Practice text (plan 11g): by its number,
 * or, with none, one to pick (Next's address on a Practice text), as
 * `readTextRequest` reads it back.
 *
 * @param id - The text's number; none for one to pick.
 * @returns The query, e.g. `'?kind=practice&id=7'` or `'?kind=practice'`.
 */
export function practiceQuery(id?: number): string {
	const params = new URLSearchParams({ [TYPING_QUERY.KIND]: 'practice' });
	if (id !== undefined) params.set(TYPING_QUERY.ID, String(id));
	return `?${params}`;
}
