/** How many missed characters the results list (plan 9.3k). */
export const MISSED_SHOWN = 5;

/**
 * Floating point's slack: `(29 / 100) * 100` is 28.999999999999996, which
 * rounded down would read 28.
 */
const ROUNDING_SLACK = 1e-9;

/**
 * A percentage as the results show it: whole, rounded down, so 100 means
 * no mistake at all (one wrong key in 300 is 99.67: 99, never 100).
 *
 * @param value - A percentage from `runMetrics` (0 to 100).
 * @returns The whole percentage.
 */
export function wholePercent(value: number): number {
	return Math.floor(value + ROUNDING_SLACK);
}

/**
 * A whole percentage written in the page's language: `96%` in English,
 * `96 %` in French (`Intl` puts the no-break space).
 *
 * @param whole - The percentage, 0 to 100.
 * @param language - The page's language (`useLanguage()`).
 * @returns The text.
 */
export function percentText(whole: number, language: string): string {
	return new Intl.NumberFormat(language, { style: 'percent' }).format(
		whole / 100
	);
}

/** One character the visitor missed, and how many wrong keys it got. */
export interface MissedCount {
	char: string;
	count: number;
}

/**
 * The characters that got the most wrong keys, for the results.
 *
 * @param missed - `runMetrics`' `missedChars`: each expected character and
 *   its wrong keys, in the order they were first missed.
 * @returns The first `MISSED_SHOWN`, most missed first; a tie keeps the
 *   order they were first missed (the sort is stable).
 */
export function topMissed(
	missed: Readonly<Record<string, number>>
): MissedCount[] {
	return Object.entries(missed)
		.map(([char, count]) => ({ char, count }))
		.sort((a, b) => b.count - a.count)
		.slice(0, MISSED_SHOWN);
}
