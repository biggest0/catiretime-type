import type { RunState } from '@/types/typingTypes';
import { accuracyPercent, isTyped } from '@/utils/typing/metrics';

/**
 * How long the run must have lasted before its WPM shows (owner, 9.3i: 1a).
 * Before, dividing by a tiny time swings wildly: 2 characters in 0.25 s
 * read as 96 WPM. After 2 s, one character more or less moves it by about
 * 6 WPM.
 */
export const LIVE_WPM_AFTER_MS = 2000;

/**
 * The net WPM so far, for the screen while typing (plan 9.3i). The same
 * formula as the result's (`runMetrics`, 8.5): the characters that stand
 * right (correct or corrected) × 60,000 ÷ (5 × the time), one division,
 * last; so at the finish, with the run's own time, it's the result's WPM.
 * Display only: the time is the on-screen clock's (`useRunClock`), never a
 * result (BP §19.2).
 *
 * @param run - The run.
 * @param elapsedMs - The time shown since its first key.
 * @returns The WPM, rounded; `null` before the first key and in the first
 *   `LIVE_WPM_AFTER_MS`.
 */
export function liveWpm(run: RunState, elapsedMs: number): number | null {
	if (run.startedAt === null || elapsedMs < LIVE_WPM_AFTER_MS) return null;
	let right = 0;
	for (const state of run.states) {
		if (state === 'correct' || state === 'corrected') right += 1;
	}
	return Math.round((right * 60_000) / (5 * elapsedMs));
}

/**
 * The accuracy so far, for the screen while typing (plan 10e): the
 * result's own formula (`accuracyPercent`) on the keys typed yet, so at
 * the finish it's the result's accuracy. A deletion counts in nothing, and
 * a key fixed later still counts as wrong once. No waiting time, unlike the
 * WPM: it's a count of keys, not a rate, so it doesn't swing.
 *
 * @param run - The run.
 * @returns The percentage, unrounded (the screen rounds it down, as the
 *   results do); `null` before the first key.
 */
export function liveAccuracy(run: RunState): number | null {
	return accuracyPercent(run.keystrokes.filter(isTyped));
}

/**
 * How far the caret has got through the text, exactly: what the progress
 * bar fills (owner, 9.3i: a bar instead of a percentage on screen).
 *
 * @param run - The run.
 * @returns From 0 (the start, or no text) to 1 (the last character typed).
 */
export function progressFraction(run: RunState): number {
	const total = run.prepared.graphemes.length;
	return total === 0 ? 0 : run.index / total;
}

/**
 * How far the caret has got through the text, in words for screen readers
 * (the bar shows it on screen; plan 9.3i).
 *
 * @param run - The run.
 * @returns Whole percents, rounded down, so 100 only once the last
 *   character is typed; 0 for no text.
 */
export function progressPercent(run: RunState): number {
	const total = run.prepared.graphemes.length;
	if (total === 0) return 0;
	return Math.floor((run.index * 100) / total);
}

/**
 * A time as the clock shows it: minutes, then two digits of seconds.
 *
 * @param ms - The time.
 * @returns The text, e.g. `'1:05'` for 65,000 ms (whole seconds, rounded
 *   down).
 */
export function clockText(ms: number): string {
	const seconds = Math.floor(ms / 1000);
	return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}
