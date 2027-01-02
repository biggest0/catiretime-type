import { PRACTICE_TEXTS, type PracticeText } from '@/constants/practiceTexts';
import type { Language } from '@/i18n/types';
import type { RunState } from '@/types/typingTypes';
import { TIMED_AHEAD, TIMED_CHUNK } from '@/utils/typing/drills';
import { extendRun } from '@/utils/typing/engine';
import { prepareText } from '@/utils/typing/prepareText';

/**
 * A run of Practice texts for a test of so many words or seconds (owner,
 * 12.13e: "if user selects lets say 25 words we only show the first 25
 * words, if its 100 words we would add another practice text to the end to
 * make up the 100 words. And the time would just type 1 practice, then if
 * one is finished and time is still not up we can type another and so
 * on"): the text chosen, then the next numbers (owner, of two: so a reload
 * or a shared link types the same run, and a timed one can grow without
 * changing the address), one line (owner: "One line, as Drills").
 */

/**
 * What separates a text's words, as `prepareText` splits them: a space or
 * a no-break space (French puts one before a colon, inside « »).
 */
const WORD_SEPARATOR = /[ \u00a0\u202f]/;

/** A word the line under the text counts: one holding a letter or digit. */
const COUNTED = /[\p{L}\p{N}]/u;

/**
 * The Practice texts from one on, in their order, the first after the
 * last: a run's texts, as many as it takes.
 *
 * @param id - The first text's number.
 * @returns Every text once, from that one; none for a number that is no
 *   text.
 */
export function practiceTextsFrom(id: number): readonly PracticeText[] {
	const start = PRACTICE_TEXTS.findIndex((text) => text.id === id);
	if (start === -1) return [];
	return [...PRACTICE_TEXTS.slice(start), ...PRACTICE_TEXTS.slice(0, start)];
}

/**
 * A Practice text as one line: its paragraphs a space apart.
 *
 * @param text - The text.
 * @param language - The page's language.
 * @returns The line.
 */
export function practiceLine(text: PracticeText, language: Language): string {
	return text.segments[language].map((segment) => segment.text).join(' ');
}

/**
 * The lines of the texts from one on, as many as it takes, round and round.
 *
 * @param id - The first text's number.
 * @param language - The page's language.
 * @returns The next line at each call; `null` with no such text.
 */
function linesFrom(id: number, language: Language): (() => string) | null {
	const texts = practiceTextsFrom(id);
	if (texts.length === 0) return null;
	let next = 0;
	return () => practiceLine(texts[next++ % texts.length], language);
}

/**
 * A Practice test of so many words (12.13e): the texts from one on, one
 * line, cut after that many words, counted as the line under the text
 * counts them (`textLength`: a word holds a letter or a digit; a colon or
 * a guillemet alone is none).
 *
 * @param id - The first text's number.
 * @param language - The page's language.
 * @param count - The words.
 * @returns The test, e.g. the first 25 words of text 7; `''` with no such
 *   text.
 */
export function practiceWordsText(
	id: number,
	language: Language,
	count: number
): string {
	const next = linesFrom(id, language);
	if (next === null) return '';
	let text = '';
	let words = 0;
	while (words < count) {
		const line = `${text === '' ? '' : ' '}${next()}`;
		// each word of the line, where it ends: cut after the count's
		const pieces = line.split(WORD_SEPARATOR);
		let end = 0;
		for (const piece of pieces) {
			end += piece.length;
			if (COUNTED.test(piece)) words += 1;
			if (words === count) return text + line.slice(0, end);
			// the separator after it
			end += 1;
		}
		text += line;
	}
	return text;
}

/**
 * A timed Practice test as it starts (12.13e): the texts from one on, one
 * line, as many as reach `TIMED_CHUNK` characters (about two minutes at 160
 * words a minute), as a drill's timed test starts; it grows as it's typed
 * (`growTimedPractice`).
 *
 * @param id - The first text's number.
 * @param language - The page's language.
 * @returns The test's text; `''` with no such text.
 */
export function timedPracticeText(id: number, language: Language): string {
	const next = linesFrom(id, language);
	if (next === null) return '';
	return reaching(next, TIMED_CHUNK);
}

/**
 * The next lines, a space between them, until they have that many
 * characters (a run adds its own space before them: `extendRun`).
 *
 * @param next - The next line.
 * @param characters - How many characters, at least.
 * @returns The lines.
 */
function reaching(next: () => string, characters: number): string {
	let text = next();
	while (text.length < characters) text += ` ${next()}`;
	return text;
}

/**
 * Grows a timed Practice test as it's typed (12.13e, as a drill's:
 * `growTimedDrill`), so it never runs out: once fewer than `TIMED_AHEAD`
 * characters are left, the next texts are added, `TIMED_CHUNK` characters
 * of them. Which text comes next is found from the run's words: the texts
 * from the first on are counted as the run prepares them (its own
 * typography), each adding its words, until they're all there.
 *
 * @param run - The run, typed so far.
 * @param id - The first text's number.
 * @param language - The page's language.
 * @returns The run with more text, or the same run: not timed, finished,
 *   or with room ahead.
 */
export function growTimedPractice(
	run: RunState,
	id: number,
	language: Language
): RunState {
	if (run.status === 'finished' || run.options.timeLimitMs === undefined) {
		return run;
	}
	if (run.prepared.graphemes.length - run.index >= TIMED_AHEAD) return run;
	const next = linesFrom(id, language);
	if (next === null) return run;

	// the texts already there, each counted by its words, and passed
	const wordsOf = (line: string) =>
		prepareText([{ text: line, breakAfter: 'end' }], run.options.typography)
			.words.length;
	for (let there = run.prepared.words.length; there > 0;) {
		there -= wordsOf(next());
	}
	return extendRun(run, reaching(next, TIMED_CHUNK));
}
