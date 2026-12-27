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

/** What separates a run's articles in the address: `id=A,B` (plan 11g-2). */
const ID_SEPARATOR = ',';

/**
 * The most articles a run takes paragraphs from, and so the most the
 * address lists (plan 11g-2): a run takes 4 paragraphs at most (the
 * Paragraphs setting, `ParagraphCount`), and each article gives at least
 * one.
 */
export const MAX_RUN_ARTICLES = 4;

/**
 * Whether a text is an article's id: a lowercase UUID (`ARTICLE_ID`).
 *
 * @param id - Anything from an address or storage.
 * @returns `true` for e.g. `'0ca44d28-1e3a-494d-bfbb-23948b6d4e96'`.
 */
export function isArticleId(id: string): boolean {
	return ARTICLE_ID.test(id);
}

/** What the typing page's address asks to type (plan D21, 11d, 11g). */
export type TextRequest =
	/** A Practice text by its number, or `null`: one to pick (a bare address). */
	| { type: 'practice'; id: number | null }
	/**
	 * The articles a run takes its paragraphs from, in order, from paragraph
	 * `from` (1+) of the first; none: random ones, to be written in (11g-2).
	 */
	| { type: 'article'; ids: readonly string[]; from: number }
	/** An id that can't be one of its kind's: "not found", asking nothing. */
	| { type: 'notFound'; kind: 'practice' | 'article' };

/**
 * A request with its text chosen (`useChosenText`): a Practice text always
 * by its number, or none matching the search.
 */
export type ChosenRequest =
	| Exclude<TextRequest, { type: 'practice' }>
	| { type: 'practice'; id: number }
	/** No Practice text holds the search (plan 11g-3b). */
	| { type: 'noMatch'; kind: 'practice' };

/**
 * Reads what the typing page's query asks to type (`/?kind=practice&id=7`,
 * `/?kind=article&id=…`). A Practice text by its number; with none, one to
 * pick, as for a bare address and anything the page can't load yet (owner,
 * 11d: 4a; 11g): no kind, a kind that isn't one, a kind built in Phase 12.
 * An article's `id` lists the run's articles (`id=A,B`, at most
 * `MAX_RUN_ARTICLES`, each once; plan 11g-2), and with none, random ones
 * are asked for. An id of the wrong shape gives "not found" (owner, 11d:
 * 2a), so no request is built from it. An article's `from` is the
 * paragraph the run starts from in the first (owner, 11e: 4a), the first
 * when it names none.
 *
 * @param params - The address's query (`useSearchParams()`).
 * @returns What to type, e.g. `{ type: 'practice', id: 7 }` or
 *   `{ type: 'article', ids: ['0ca44d28-…'], from: 2 }`.
 */
export function readTextRequest(params: URLSearchParams): TextRequest {
	const kind = params.get(TYPING_QUERY.KIND);
	const id = params.get(TYPING_QUERY.ID);

	if (kind === 'practice' && id) {
		return PRACTICE_ID.test(id)
			? { type: 'practice', id: Number(id) }
			: { type: 'notFound', kind: 'practice' };
	}
	if (kind === 'article') {
		// none named: random ones, written in once they come (11g-2)
		if (!id) return { type: 'article', ids: [], from: 1 };
		// a list the page never writes is no run: too long, a repeat, a bad id
		const ids = id.split(ID_SEPARATOR);
		const listed =
			ids.length <= MAX_RUN_ARTICLES &&
			new Set(ids).size === ids.length &&
			ids.every(isArticleId);
		if (!listed) return { type: 'notFound', kind: 'article' };
		return {
			type: 'article',
			ids,
			from: readQueryNumber(params.get(TYPING_QUERY.FROM)),
		};
	}
	return { type: 'practice', id: null };
}

/**
 * The typing page's query for an article run (plan 11e: Next's address;
 * Browse's "Type This", 11f; several articles and random ones, 11g-2), as
 * `readTextRequest` reads it back. The first paragraph needs no `from`, and
 * no article listed asks for random ones (`from` then means nothing).
 *
 * @param ids - The run's articles, in order; none for random ones.
 * @param from - The paragraph the run starts from in the first (1 by default).
 * @param search - The search, kept last (11g-3b); none by default.
 * @returns The query, e.g. `'?kind=article&id=0ca44d28-…,7d1e…&from=2&q=cat'`.
 */
export function articleQuery(
	ids: readonly string[],
	from = 1,
	search: string | null = null
): string {
	const params = new URLSearchParams({ [TYPING_QUERY.KIND]: 'article' });
	if (ids.length > 0) {
		params.set(TYPING_QUERY.ID, ids.join(ID_SEPARATOR));
		if (from > 1) params.set(TYPING_QUERY.FROM, String(from));
	}
	if (search !== null) params.set(TYPING_QUERY.SEARCH, search);
	// the comma between ids as typed: URLSearchParams writes it %2C, which
	// reads back the same but not to the eye (an id never holds one)
	return `?${params.toString().replaceAll('%2C', ID_SEPARATOR)}`;
}

/**
 * The typing page's query for a Practice text (plan 11g): by its number,
 * or, with none, one to pick (Next's address on a Practice text), as
 * `readTextRequest` reads it back.
 *
 * @param id - The text's number; none for one to pick.
 * @param search - The search, kept last (11g-3b); none by default.
 * @returns The query, e.g. `'?kind=practice&id=7'`, `'?kind=practice'` or
 *   `'?kind=practice&id=7&q=cat'`.
 */
export function practiceQuery(
	id?: number,
	search: string | null = null
): string {
	const params = new URLSearchParams({ [TYPING_QUERY.KIND]: 'practice' });
	if (id !== undefined) params.set(TYPING_QUERY.ID, String(id));
	if (search !== null) params.set(TYPING_QUERY.SEARCH, search);
	return `?${params}`;
}

/**
 * The longest search kept (plan 11g-3b): the backend's
 * (`SEARCH_TEXT_MAX_LENGTH`, handoff §19), so the field takes no more and
 * an address's longer one is cut as the backend would cut it.
 */
export const SEARCH_MAX_LENGTH = 200;

/**
 * A search as it's kept and sent (plan 11g-3b): its ends trimmed, each run
 * of spaces one space (the no-break ones too), its first
 * `SEARCH_MAX_LENGTH` characters.
 *
 * @param text - What was typed, or what the address says.
 * @returns The search, e.g. `'cat food'`, or `null` for none (empty, or
 *   only spaces).
 */
export function cleanSearch(text: string): string | null {
	const tidy = text
		.replace(/\s+/g, ' ')
		.trim()
		.slice(0, SEARCH_MAX_LENGTH)
		.trim();
	return tidy === '' ? null : tidy;
}

/**
 * The search the typing page's address holds (`?q=…`, plan 11g-3b; D21: in
 * the query, so a reload, Back or a shared link keeps it). It's read apart
 * from the text asked for: it applies to whatever kind is shown.
 *
 * @param params - The address's query (`useSearchParams()`).
 * @returns The search, e.g. `'cat'`, or `null`.
 */
export function readSearch(params: URLSearchParams): string | null {
	const search = params.get(TYPING_QUERY.SEARCH);
	return search === null ? null : cleanSearch(search);
}
