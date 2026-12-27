import { SEEN_TEXTS } from '@/constants/keys';

/** The texts this tab has shown, by kind, oldest first (plan 11g). */
export interface SeenTexts {
	/** The Practice texts' numbers. */
	practice: readonly number[];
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
 * Reads the texts this tab has shown (`sessionStorage`: gone with the tab).
 * Never throws: nothing saved, a value that isn't one, or storage that
 * refuses (a blocked or private window) gives nothing seen, which only
 * means a text may come again sooner.
 *
 * @returns The seen texts, e.g. `{ practice: [3, 1] }`.
 */
export function readSeen(): SeenTexts {
	try {
		const saved: unknown = JSON.parse(
			sessionStorage.getItem(SEEN_TEXTS) ?? 'null'
		);
		const practice =
			typeof saved === 'object' && saved !== null && 'practice' in saved
				? saved.practice
				: null;
		return {
			practice: Array.isArray(practice) ? practice.filter(isTextNumber) : [],
		};
	} catch {
		return { practice: [] };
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
