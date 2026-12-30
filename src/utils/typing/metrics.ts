/**
 * A finished run's results (plan 8.5). Pure arithmetic on the run: no clock,
 * no rounding (the screen rounds).
 */

import type {
	CharState,
	Keystroke,
	PreparedText,
	RunMetrics,
	RunState,
	SlowWord,
	TypedKeystroke,
} from '@/types/typingTypes';

/** A run shorter than this has no score: its numbers would mean nothing. */
const MIN_DURATION_MS = 1000;

/** The standard word for WPM: 5 characters, spaces included. */
const CHARS_PER_WORD = 5;

const MS_PER_SECOND = 1000;
const MS_PER_MINUTE = 60_000;

/** How many of the slowest words the results list. */
const SLOWEST_WORD_COUNT = 5;

/**
 * Whether a log entry is a typed key: the metrics count those only, never
 * the deletions (owner, 8.7a) or a timed run's end (plan 12.2a).
 *
 * @param key - An entry of the run's log.
 * @returns `true` for a typed key.
 */
export function isTyped(key: Keystroke): key is TypedKeystroke {
	return key.type === 'insert';
}

/**
 * Words per minute for a number of characters over a time.
 *
 * @param chars - How many characters (or keys).
 * @param ms - Over how long, in milliseconds; more than 0.
 * @returns The WPM, e.g. 52 for 13 characters in 3 seconds.
 */
function wpm(chars: number, ms: number): number {
	// one division, last: (6 ÷ 5) ÷ 0.1 would give 11.999999999999998
	return (chars * MS_PER_MINUTE) / (CHARS_PER_WORD * ms);
}

/**
 * How many characters ended in each state.
 *
 * @param states - The run's character states.
 * @returns A count per state.
 */
function countStates(states: readonly CharState[]): Record<CharState, number> {
	const counts = { pending: 0, correct: 0, incorrect: 0, corrected: 0 };
	for (const charState of states) counts[charState] += 1;
	return counts;
}

/**
 * The raw WPM of each full second (owner, 8.5). A key belongs to the second
 * it ends in, and the first key starts the clock, so it takes no time (as in
 * the duration): an even rhythm gives even seconds. What follows the last
 * full second is added to it, so no point covers less than a second (a key
 * in a last 0.05 s would read 240 WPM).
 *
 * @param typed - The run's typed keys.
 * @param startedAt - The first key's time.
 * @param durationMs - The run's duration; 1 second or more.
 * @returns One raw WPM per full second.
 */
function rawBySecond(
	typed: readonly TypedKeystroke[],
	startedAt: number,
	durationMs: number
): number[] {
	const seconds = Math.floor(durationMs / MS_PER_SECOND);
	const counts = new Array<number>(seconds).fill(0);

	for (const { t } of typed) {
		const elapsed = t - startedAt;
		// the key that started the clock
		if (elapsed <= 0) continue;
		const second = Math.min(
			Math.ceil(elapsed / MS_PER_SECOND) - 1,
			seconds - 1
		);
		counts[second] += 1;
	}

	return counts.map((count, second) => {
		const isLast = second === seconds - 1;
		const windowMs = isLast
			? durationMs - second * MS_PER_SECOND
			: MS_PER_SECOND;
		return wpm(count, windowMs);
	});
}

/**
 * The net WPM so far at each full second, from what the engine noted then
 * (`progress`), the last point running to the finish: the run's net WPM.
 *
 * @param progress - The characters right at each second.
 * @param seconds - How many points (the raw line's count).
 * @param netWpm - The run's net WPM, the last point.
 * @returns One net WPM per point.
 */
function netBySecond(
	progress: readonly number[],
	seconds: number,
	netWpm: number
): number[] {
	const points: number[] = [];
	for (let second = 1; second < seconds; second += 1) {
		points.push(wpm(progress[second - 1], second * MS_PER_SECOND));
	}
	points.push(netWpm);
	return points;
}

/**
 * How steady the typing was: 100 × (1 − the coefficient of variation of the
 * per-second raw WPM: its standard deviation, over the whole population,
 * divided by its average), held between 0 and 100.
 *
 * @param raw - The raw WPM of each second.
 * @returns 100 for an even rhythm, lower the more it varies; 0 with no
 *   typing at all.
 */
function consistencyOf(raw: readonly number[]): number {
	const mean = raw.reduce((sum, value) => sum + value, 0) / raw.length;
	if (mean === 0) return 0;

	const variance =
		raw.reduce((sum, value) => sum + (value - mean) ** 2, 0) / raw.length;
	const score = 100 * (1 - Math.sqrt(variance) / mean);
	return Math.min(100, Math.max(0, score));
}

/**
 * For each expected character, how many wrong keys it got.
 *
 * @param typed - The run's typed keys.
 * @returns e.g. `{ b: 1, d: 2 }`.
 */
function missedCharsOf(
	typed: readonly TypedKeystroke[]
): Record<string, number> {
	const missed: Record<string, number> = {};
	for (const { expected, correct } of typed) {
		if (!correct) missed[expected] = (missed[expected] ?? 0) + 1;
	}
	return missed;
}

/**
 * The words with the most time per letter (owner, 8.5): from the key typed
 * before a word (usually the space) to its last key, so hesitating before it
 * and fixing it both count, divided by its length. The first word has no key
 * before it: from its own first key. Slowest first; a tie keeps text order.
 * Only the words the cursor got to the end of: a timed run can stop in the
 * middle of one (plan 12.2a), which would read as fast.
 *
 * @param prepared - The run's text.
 * @param typed - The run's typed keys.
 * @param cursor - Where the run's cursor ended.
 * @returns Up to `SLOWEST_WORD_COUNT` words.
 */
function slowestWordsOf(
	prepared: PreparedText,
	typed: readonly TypedKeystroke[],
	cursor: number
): SlowWord[] {
	const { graphemes, words } = prepared;

	// which word each character belongs to (-1 between words)
	const wordAt = new Array<number>(graphemes.length).fill(-1);
	words.forEach(({ start, end }, word) => wordAt.fill(word, start, end));

	// each word's first and last typed key
	const first = new Array<number>(words.length).fill(-1);
	const last = new Array<number>(words.length).fill(-1);
	typed.forEach(({ index }, position) => {
		const word = wordAt[index];
		if (word === -1) return;
		if (first[word] === -1) first[word] = position;
		last[word] = position;
	});

	const timed: SlowWord[] = [];
	words.forEach(({ start, end }, word) => {
		// not typed, or not to its end
		if (first[word] === -1 || end > cursor) return;
		const from = typed[Math.max(first[word] - 1, 0)].t;
		const to = typed[last[word]].t;
		timed.push({
			start,
			end,
			text: graphemes.slice(start, end).join(''),
			msPerChar: (to - from) / (end - start),
		});
	});

	// sort keeps equal elements in order (ES2019): a tie stays in text order
	return timed
		.sort((a, b) => b.msPerChar - a.msPerChar)
		.slice(0, SLOWEST_WORD_COUNT);
}

/**
 * The accuracy of some typed keys: the right ones out of all, in percent,
 * unrounded (the screen rounds). One formula for the results and the live
 * row (plan 10e), so the two agree at the finish.
 *
 * @param typed - The typed keys (the log's deletions left out).
 * @returns From 0 to 100; `null` with no key.
 */
export function accuracyPercent(
	typed: readonly TypedKeystroke[]
): number | null {
	if (typed.length === 0) return null;
	const right = typed.filter(({ correct }) => correct).length;
	return (right / typed.length) * 100;
}

/**
 * A finished run's results (plan 8.5). No score for a run that isn't
 * finished, or that took under a second: so no `Infinity` or `NaN` reaches
 * the screen.
 *
 * @param state - The run.
 * @returns Its metrics, or `null` ("too short to score", or not finished).
 */
export function runMetrics(state: RunState): RunMetrics | null {
	const { status, startedAt, endedAt } = state;
	if (status !== 'finished' || startedAt === null || endedAt === null) {
		return null;
	}
	const durationMs = endedAt - startedAt;
	if (durationMs < MIN_DURATION_MS) return null;

	// the keys typed: the log's deletions count in no number
	const typed = state.keystrokes.filter(isTyped);
	const counts = countStates(state.states);
	const netWpm = wpm(counts.correct + counts.corrected, durationMs);
	const raw = rawBySecond(typed, startedAt, durationMs);

	return {
		durationMs,
		netWpm,
		rawWpm: wpm(typed.length, durationMs),
		// a finished run has keys; the fallback keeps a NaN out regardless
		accuracy: accuracyPercent(typed) ?? 0,
		consistency: consistencyOf(raw),
		chars: {
			correct: counts.correct,
			incorrect: counts.incorrect,
			corrected: counts.corrected,
			keystrokes: typed.length,
		},
		wpmSeries: { net: netBySecond(state.progress, raw.length, netWpm), raw },
		missedChars: missedCharsOf(typed),
		slowestWords: slowestWordsOf(state.prepared, typed, state.index),
	};
}
