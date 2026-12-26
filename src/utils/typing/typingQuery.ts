import { TYPING_QUERY } from '@/constants/routes';

/**
 * An article's id: a lowercase UUID, as every article's is (53 of 53,
 * counted on 2026-12-25; plan 11b). Checked before asking, since
 * `encodeURIComponent` leaves `.` and `..` as steps of a path (K92).
 */
const ARTICLE_ID =
	/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** What the typing page's address asks to type (plan D21, 11d). */
export type TextRequest =
	/** The sample text: a bare address, or what the page can't load yet. */
	| { type: 'sample' }
	/** One article, by an id of the right shape. */
	| { type: 'article'; id: string }
	/** An article id that can't be one: "not found", asking nothing. */
	| { type: 'notFound' };

/**
 * Reads what the typing page's query asks to type (`/?kind=article&id=…`).
 * Anything the page can't load yet gives the sample text, as a bare
 * address does (owner, 11d: 4a): no kind, a kind that isn't one, a kind
 * built in Phase 12, or an article with no id (a random one comes with
 * 11g). An article id of the wrong shape gives "not found" (owner, 11d:
 * 2a), so no request is built from it.
 *
 * @param params - The address's query (`useSearchParams()`).
 * @returns What to type, e.g. `{ type: 'article', id: '0ca44d28-…' }`.
 */
export function readTextRequest(params: URLSearchParams): TextRequest {
	if (params.get(TYPING_QUERY.KIND) !== 'article') return { type: 'sample' };

	const id = params.get(TYPING_QUERY.ID);
	if (!id) return { type: 'sample' };

	return ARTICLE_ID.test(id) ? { type: 'article', id } : { type: 'notFound' };
}
