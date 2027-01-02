import { TYPING_QUERY } from '@/constants/routes';
import type { WorkForm } from '@/types/passageTypes';
import { readQueryNumber } from '@/utils/queryNumber';
import { randomIndex, type Random } from '@/utils/typing/random';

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

/**
 * The library's two kinds on the typing page, Prose and Poems (plan 12.5c;
 * owner: 1b): each the form of its works, by the same name, so the
 * address names the form (`/?kind=poem`).
 */
export type PassageKind = WorkForm;

/**
 * Whether an address's kind is one of the library's (plan 12.5c).
 *
 * @param kind - The address's `kind`, or `null`.
 * @returns `true` for `'prose'` and `'poem'`.
 */
const isPassageKind = (kind: string | null): kind is PassageKind =>
	kind === 'prose' || kind === 'poem';

/** What the typing page's address asks to type (plan D21, 11d, 11g). */
export type TextRequest =
	/**
	 * A Practice text by its number, or `null`: one to pick (a bare
	 * address); as a test of so many words or seconds (12.13e), none for the
	 * whole text.
	 */
	| { type: 'practice'; id: number | null; length?: PracticeLength }
	/**
	 * The articles a run takes its paragraphs from, in order, from paragraph
	 * `from` (1+) of the first; none: random ones, to be written in (11g-2).
	 */
	| { type: 'article'; ids: readonly string[]; from: number }
	/** A quote by its id, or `null`: a random one to write in (12.5b). */
	| { type: 'quote'; id: string | null }
	/**
	 * A prose passage or a poem by its id, or `null`: a random one of the
	 * kind to write in (12.5c).
	 */
	| { type: PassageKind; id: string | null }
	/**
	 * A drill lesson by its id, or `null`: lesson 1 (12.5e), typed as
	 * written; a random test of it read too, for 12.5f and 12.5g.
	 */
	| { type: 'drill'; id: string | null; test: DrillTest | null }
	/** An id that can't be one of its kind's: "not found", asking nothing. */
	| {
			type: 'notFound';
			kind: 'practice' | 'article' | 'quote' | PassageKind | 'drill';
	  };

/**
 * A request with its text chosen (`useChosenText`): a Practice text always
 * by its number, or none matching the search; a drill always by its lesson
 * (12.5e), a random test of it always with its seed (12.5f).
 */
export type ChosenRequest =
	| Exclude<TextRequest, { type: 'practice' } | { type: 'drill' }>
	| { type: 'practice'; id: number; length?: PracticeLength }
	| { type: 'drill'; id: string; test: SeededTest | null }
	/**
	 * No Practice text holds the search (plan 11g-3b); a test's length kept
	 * (12.13e), so the toolbar shows it and clearing the search keeps it.
	 */
	| { type: 'noMatch'; kind: 'practice'; length?: PracticeLength };

/**
 * Reads what the typing page's query asks to type (`/?kind=practice&id=7`,
 * `/?kind=article&id=…`). A Practice text by its number; with none, one to
 * pick, as for a bare address and anything the page can't load yet (owner,
 * 11d: 4a; 11g): no kind, a kind that isn't one, a kind built in Phase 12.
 * An article's `id` lists the run's articles (`id=A,B`, at most
 * `MAX_RUN_ARTICLES`, each once; plan 11g-2), and with none, random ones
 * are asked for. A quote's names one quote, by its id; with none, a random
 * one is asked for (12.5b); a prose passage's or a poem's the same (12.5c).
 * A drill's names its lesson, and perhaps a random test of it
 * (`readDrillRequest`, 12.5e).
 * An id of the wrong shape gives "not found" (owner, 11d: 2a), so no
 * request is built from it. An article's `from` is the
 * paragraph the run starts from in the first (owner, 11e: 4a), the first
 * when it names none.
 *
 * @param params - The address's query (`useSearchParams()`).
 * @returns What to type, e.g. `{ type: 'practice', id: 7 }`,
 *   `{ type: 'article', ids: ['0ca44d28-…'], from: 2 }`, `{ type: 'quote',
 *   id: null }`, `{ type: 'poem', id: '0ca44d28-…' }` or `{ type: 'drill',
 *   id: '7', test: null }`.
 */
export function readTextRequest(params: URLSearchParams): TextRequest {
	const kind = params.get(TYPING_QUERY.KIND);
	const id = params.get(TYPING_QUERY.ID);

	if (kind === 'practice') {
		// a test of it, so many words or seconds (12.13e), none for the whole
		const length = readPracticeLength(params);
		const test = length === null ? {} : { length };
		if (!id) return { type: 'practice', id: null, ...test };
		return PRACTICE_ID.test(id)
			? { type: 'practice', id: Number(id), ...test }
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
	if (kind === 'quote' || isPassageKind(kind)) {
		// none named: a random one, written in once it comes (12.5b, 12.5c);
		// an id of another shape asks nothing (K92: every backend id is a UUID)
		if (!id) return { type: kind, id: null };
		return ARTICLE_ID.test(id)
			? { type: kind, id }
			: { type: 'notFound', kind };
	}
	if (kind === 'drill') return readDrillRequest(params);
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
 * `readTextRequest` reads it back; as a test of so many words or seconds
 * after it (12.13e).
 *
 * @param id - The text's number; none for one to pick.
 * @param search - The search, kept last (11g-3b); none by default.
 * @param length - Its test's length; none for the whole text.
 * @returns The query, e.g. `'?kind=practice&id=7'`, `'?kind=practice'`,
 *   `'?kind=practice&id=7&words=25'` or `'?kind=practice&id=7&q=cat'`.
 */
export function practiceQuery(
	id?: number,
	search: string | null = null,
	length: PracticeLength | null = null
): string {
	const params = new URLSearchParams({ [TYPING_QUERY.KIND]: 'practice' });
	if (id !== undefined) params.set(TYPING_QUERY.ID, String(id));
	if (length?.type === 'time') {
		params.set(TYPING_QUERY.TIME, String(length.seconds));
	} else if (length?.type === 'words') {
		params.set(TYPING_QUERY.WORDS, String(length.count));
	}
	if (search !== null) params.set(TYPING_QUERY.SEARCH, search);
	return `?${params}`;
}

/**
 * The typing page's query for a quote (plan 12.5b): by its id, or, with
 * none, a random one to write in (New Text and Next on a quote, the kind
 * chosen), as `readTextRequest` reads it back.
 *
 * @param id - The quote's id; none for a random one.
 * @param search - The search, kept last (11g-3b); none by default.
 * @returns The query, e.g. `'?kind=quote&id=a1b2…'` or `'?kind=quote&q=cat'`.
 */
export function quoteQuery(id?: string, search: string | null = null): string {
	const params = new URLSearchParams({ [TYPING_QUERY.KIND]: 'quote' });
	if (id !== undefined) params.set(TYPING_QUERY.ID, id);
	if (search !== null) params.set(TYPING_QUERY.SEARCH, search);
	return `?${params}`;
}

/**
 * The typing page's query for a prose passage or a poem (plan 12.5c): by
 * its id, or, with none, a random one of the kind to write in (New Text,
 * the kind chosen, Next after a work's last passage or with a search), as
 * `readTextRequest` reads it back.
 *
 * @param kind - Prose or Poems.
 * @param id - The passage's id; none for a random one.
 * @param search - The search, kept last (11g-3b); none by default.
 * @returns The query, e.g. `'?kind=poem&id=a1b2…'` or `'?kind=prose&q=cat'`.
 */
export function passageQuery(
	kind: PassageKind,
	id?: string,
	search: string | null = null
): string {
	const params = new URLSearchParams({ [TYPING_QUERY.KIND]: kind });
	if (id !== undefined) params.set(TYPING_QUERY.ID, id);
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

/**
 * A random test's lengths, timed (owner, 12.4c: 2a): only these, so
 * results stay comparable (Stats, Phase 13). An address's other value is
 * read as `DEFAULT_DRILL_SECONDS`.
 */
export const DRILL_SECONDS = [15, 30, 60, 120] as const;

/** A timed random test's length in seconds: one of `DRILL_SECONDS`. */
export type DrillSeconds = (typeof DRILL_SECONDS)[number];

/**
 * A random test's lengths in chunks (owner, 12.4c: 2a, and "chunks" for
 * what `drills.ts` calls a group: one of its spaced-apart pieces, `ekh`).
 * An address's other value is read as `DEFAULT_DRILL_CHUNKS`.
 */
export const DRILL_CHUNKS = [10, 25, 50, 100] as const;

/** A random test's length in chunks: one of `DRILL_CHUNKS`. */
export type DrillChunks = (typeof DRILL_CHUNKS)[number];

/**
 * A Practice test's lengths in words (owner, 12.13e), a drill's chunks'
 * four; its seconds are a drill's too (`DRILL_SECONDS`). An address's other
 * value is read as `DEFAULT_PRACTICE_WORDS`.
 */
export const PRACTICE_WORDS = [10, 25, 50, 100] as const;

/** A Practice test's length in words: one of `PRACTICE_WORDS`. */
export type PracticeWords = (typeof PRACTICE_WORDS)[number];

/**
 * How long a Practice test is (owner, 12.13e): so many seconds, the texts
 * from the one chosen on until the time is up, or so many words of them.
 */
export type PracticeLength =
	| { type: 'time'; seconds: DrillSeconds }
	| { type: 'words'; count: PracticeWords };

/** A timed test's length when the address's isn't offered (owner, 3a). */
const DEFAULT_DRILL_SECONDS: DrillSeconds = 30;

/** A test's chunks when the address's count isn't offered (plan §3.5). */
const DEFAULT_DRILL_CHUNKS: DrillChunks = 25;

/** A Practice test's words when the address's count isn't offered. */
const DEFAULT_PRACTICE_WORDS: PracticeWords = 25;

/**
 * The highest seed an address holds (owner, 12.4c: 4a): six digits, so it
 * stays short; a million tests for each lesson and length.
 */
export const MAX_SEED = 999_999;

/** A seed in the address: 1 to `MAX_SEED`, digits only, no leading zero. */
const SEED = /^[1-9]\d{0,5}$/;

/** How long a random test is: so many seconds, or so many chunks. */
export type DrillLength =
	| { type: 'time'; seconds: DrillSeconds }
	| { type: 'chunks'; count: DrillChunks };

/** A drill's random test (plan 12.4c): its length and its seed. */
export interface DrillTest {
	length: DrillLength;
	/** The same seed, the same test; `null`: one to pick and write in. */
	seed: number | null;
}

/** A random test with its seed chosen (`useChosenText`, plan 12.5f). */
export interface SeededTest extends DrillTest {
	seed: number;
}

/** What a drill's address asks to type (plan 12.4c, D23). */
export type DrillRequest =
	/**
	 * A lesson: a built-in one's number (`'7'`) or a backend one's UUID,
	 * `null` for one to choose (12.5); typed as written (`test: null`) or
	 * as a random test.
	 */
	| { type: 'drill'; id: string | null; test: DrillTest | null }
	/** An id no lesson can have: "not found", asking nothing. */
	| { type: 'notFound'; kind: 'drill' };

/**
 * The value a list offers that an address names, written as the page
 * writes it (`'30'`, never `'030'` or `'30.0'`).
 *
 * @param values - What's offered.
 * @param text - The address's value.
 * @returns That value, or `undefined` for one not offered.
 */
function offered<T extends number>(
	values: readonly T[],
	text: string
): T | undefined {
	return values.find((value) => String(value) === text);
}

/**
 * Reads a drill's random test from its address (owner, 12.4c: 1a): a
 * length makes one, `time` before `chunks` (the page never writes both),
 * and a length not offered is its kind's default.
 *
 * @param params - The address's query.
 * @returns The test, or `null` with no length: the lesson as written.
 */
function readDrillTest(params: URLSearchParams): DrillTest | null {
	const time = params.get(TYPING_QUERY.TIME);
	const chunks = params.get(TYPING_QUERY.CHUNKS);
	let length: DrillLength;
	if (time !== null) {
		const seconds = offered(DRILL_SECONDS, time) ?? DEFAULT_DRILL_SECONDS;
		length = { type: 'time', seconds };
	} else if (chunks !== null) {
		const count = offered(DRILL_CHUNKS, chunks) ?? DEFAULT_DRILL_CHUNKS;
		length = { type: 'chunks', count };
	} else {
		return null;
	}
	// a seed the page never writes is none: a new one is picked (12.5)
	const seed = params.get(TYPING_QUERY.SEED);
	return {
		length,
		seed: seed !== null && SEED.test(seed) ? Number(seed) : null,
	};
}

/**
 * Reads a Practice test's length from its address (owner, 12.13e), as a
 * drill's: `time` before `words` (the page never writes both), a length
 * not offered its kind's default.
 *
 * @param params - The address's query.
 * @returns The length, or `null` with none: the whole text.
 */
function readPracticeLength(params: URLSearchParams): PracticeLength | null {
	const time = params.get(TYPING_QUERY.TIME);
	if (time !== null) {
		return {
			type: 'time',
			seconds: offered(DRILL_SECONDS, time) ?? DEFAULT_DRILL_SECONDS,
		};
	}
	const words = params.get(TYPING_QUERY.WORDS);
	if (words !== null) {
		return {
			type: 'words',
			count: offered(PRACTICE_WORDS, words) ?? DEFAULT_PRACTICE_WORDS,
		};
	}
	return null;
}

/**
 * Reads what a drill's address asks to type (plan 12.4c, D23):
 * `/?kind=drill&id=7` lesson 7 as written, `…&time=30&seed=482193` a
 * 30-second random test of it, `…&chunks=25&seed=482193` one of 25
 * chunks. The lesson is a built-in one's number (1 to 999, digits only,
 * no leading zero, as a Practice text's) or a backend one's lowercase
 * UUID (every backend id's shape, handoff §22); another id is "not found",
 * so no request is built from it (K92). The caller has read the kind:
 * `readTextRequest` calls this for `kind=drill` (12.5e).
 *
 * @param params - The address's query (`useSearchParams()`).
 * @returns What to type, e.g. `{ type: 'drill', id: '7', test: { length:
 *   { type: 'time', seconds: 30 }, seed: 482193 } }`.
 */
export function readDrillRequest(params: URLSearchParams): DrillRequest {
	const id = params.get(TYPING_QUERY.ID);
	// none named (or empty): one for the page to choose
	if (!id) return { type: 'drill', id: null, test: readDrillTest(params) };
	if (!PRACTICE_ID.test(id) && !ARTICLE_ID.test(id)) {
		return { type: 'notFound', kind: 'drill' };
	}
	return { type: 'drill', id, test: readDrillTest(params) };
}

/**
 * The lesson Drills opens on when its address names none (owner, 12.5e:
 * 2a): the first built into the app, which needs nothing loaded to be
 * named.
 */
export const FIRST_DRILL_LESSON = '1';

/**
 * The typing page's query for a drill (plan 12.4c), as `readDrillRequest`
 * reads it back: the lesson, then its random test's length and seed.
 *
 * @param id - The lesson's id (`'7'`, a UUID); none for one to choose.
 * @param test - Its random test; none for the lesson as written.
 * @returns The query, e.g. `'?kind=drill&id=7&time=30&seed=482193'`; no
 *   seed when the test has none yet, for the page to pick.
 */
export function drillQuery(
	id: string | null,
	test: DrillTest | null = null
): string {
	const params = new URLSearchParams({ [TYPING_QUERY.KIND]: 'drill' });
	if (id !== null) params.set(TYPING_QUERY.ID, id);
	if (test !== null) {
		const { length, seed } = test;
		if (length.type === 'time') {
			params.set(TYPING_QUERY.TIME, String(length.seconds));
		} else {
			params.set(TYPING_QUERY.CHUNKS, String(length.count));
		}
		if (seed !== null) params.set(TYPING_QUERY.SEED, String(seed));
	}
	return `?${params}`;
}

/**
 * A new random test's seed (owner, 12.4c: 4a), for an address with none.
 *
 * @param random - A number from 0 up to 1 (`Math.random`; tests give their
 *   own).
 * @returns A whole number from 1 to `MAX_SEED`, e.g. `482193`.
 */
export function pickSeed(random: Random = Math.random): number {
	return 1 + randomIndex(random, MAX_SEED);
}
