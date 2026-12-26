import { TYPING_QUERY } from '@/constants/routes';

/**
 * An article's id: a lowercase UUID, as every article's is (53 of 53,
 * counted on 2026-12-25; plan 11b). Checked before asking, since
 * `encodeURIComponent` leaves `.` and `..` as steps of a path (K92).
 */
const ARTICLE_ID =
	/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/**
 * A paragraph number in the address: 1 to 999, written as digits only, so
 * `0`, `-1`, `1.5` or `2x` are no paragraph.
 */
const PARAGRAPH_NUMBER = /^[1-9][0-9]{0,2}$/;

/** What the typing page's address asks to type (plan D21, 11d). */
export type TextRequest =
	/** The sample text: a bare address, or what the page can't load yet. */
	| { type: 'sample' }
	/** One article, by an id of the right shape, from paragraph `from` (1+). */
	| { type: 'article'; id: string; from: number }
	/** An article id that can't be one: "not found", asking nothing. */
	| { type: 'notFound' };

/**
 * Reads what the typing page's query asks to type (`/?kind=article&id=…`).
 * Anything the page can't load yet gives the sample text, as a bare
 * address does (owner, 11d: 4a): no kind, a kind that isn't one, a kind
 * built in Phase 12, or an article with no id (a random one comes with
 * 11g). An article id of the wrong shape gives "not found" (owner, 11d:
 * 2a), so no request is built from it. `from` is the paragraph the run
 * starts from (owner, 11e: 4a), the first when it names none.
 *
 * @param params - The address's query (`useSearchParams()`).
 * @returns What to type, e.g. `{ type: 'article', id: '0ca44d28-…', from: 2 }`.
 */
export function readTextRequest(params: URLSearchParams): TextRequest {
	if (params.get(TYPING_QUERY.KIND) !== 'article') return { type: 'sample' };

	const id = params.get(TYPING_QUERY.ID);
	if (!id) return { type: 'sample' };

	if (!ARTICLE_ID.test(id)) return { type: 'notFound' };

	const from = params.get(TYPING_QUERY.FROM) ?? '';
	return {
		type: 'article',
		id,
		from: PARAGRAPH_NUMBER.test(from) ? Number(from) : 1,
	};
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
