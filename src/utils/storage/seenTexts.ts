import { SEEN_TEXTS } from '@/constants/keys';
import { isArticleId } from '@/utils/typing/typingQuery';

/**
 * The texts this tab has shown, by kind, oldest first (plan 11g, 11g-2,
 * 12.5b, 12.5c).
 */
export interface SeenTexts {
	/** The Practice texts' numbers. */
	practice: readonly number[];
	/** The articles' ids (11g-2), the latest `MAX_EXCLUDED` (`addSeenIds`). */
	article: readonly string[];
	/** The quotes' ids (12.5b), the same way. */
	quote: readonly string[];
	/** The prose passages' ids (12.5c), the same way. */
	prose: readonly string[];
	/** The poems' ids (12.5c), apart from the prose: each kind its round. */
	poem: readonly string[];
}

/**
 * Whether a value is a Practice text's number as saved: a whole number
 * from 1.
 *
 * @param value - Anything read back.
 * @returns `true` for e.g. `7`.
 */
const isTextNumber = (value: unknown): value is number =>
	Number.isInteger(value) && (value as number) >= 1;

/**
 * Whether a value is a backend text's id as saved: an article's, a quote's
 * or a passage's, a lowercase UUID (`isArticleId`: every backend id's shape).
 *
 * @param value - Anything read back.
 * @returns `true` for e.g. `'0ca44d28-1e3a-494d-bfbb-23948b6d4e96'`.
 */
const isSavedId = (value: unknown): value is string =>
	typeof value === 'string' && isArticleId(value);

/**
 * One kind's list as saved, keeping only the values of its shape.
 *
 * @param saved - What was read back, whole.
 * @param kind - The kind's name in it.
 * @param isValue - Whether a value is that kind's.
 * @returns The list, e.g. `[3, 1]`, or nothing when it's missing.
 */
function savedList<Value>(
	saved: unknown,
	kind: keyof SeenTexts,
	isValue: (value: unknown) => value is Value
): Value[] {
	const list =
		typeof saved === 'object' && saved !== null && kind in saved
			? (saved as Record<string, unknown>)[kind]
			: null;
	return Array.isArray(list) ? list.filter(isValue) : [];
}

/**
 * Reads the texts this tab has shown (`sessionStorage`: gone with the tab).
 * Never throws: nothing saved, a value that isn't one, or storage that
 * refuses (a blocked or private window) gives nothing seen, which only
 * means a text may come again sooner. A memory saved before a kind joined
 * it (the articles, 11g-2; the quotes, 12.5b; Prose and Poems, 12.5c)
 * reads that kind as nothing seen.
 *
 * @returns The seen texts, e.g.
 *   `{ practice: [3, 1], article: ['0ca44d28-…'] }`.
 */
export function readSeen(): SeenTexts {
	try {
		const saved: unknown = JSON.parse(
			sessionStorage.getItem(SEEN_TEXTS) ?? 'null'
		);
		return {
			practice: savedList(saved, 'practice', isTextNumber),
			article: savedList(saved, 'article', isSavedId),
			quote: savedList(saved, 'quote', isSavedId),
			prose: savedList(saved, 'prose', isSavedId),
			poem: savedList(saved, 'poem', isSavedId),
		};
	} catch {
		return { practice: [], article: [], quote: [], prose: [], poem: [] };
	}
}

/**
 * Saves the texts this tab has shown. A refusal (storage blocked or full)
 * is ignored, unlogged: the memory is a nicety, and a log line on every
 * text would say nothing new.
 *
 * @param seen - Every kind's seen texts.
 */
export function writeSeen(seen: SeenTexts): void {
	try {
		sessionStorage.setItem(SEEN_TEXTS, JSON.stringify(seen));
	} catch {
		// the next pick may repeat a text, nothing more
	}
}
