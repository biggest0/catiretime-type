import type { DrillKeys } from '@/types/drillTypes';
import type { RunState } from '@/types/typingTypes';
import { extendRun } from '@/utils/typing/engine';
import { splitGraphemes } from '@/utils/typing/prepareText';
import {
	randomIndex,
	randomItem,
	seededRandom,
	type Random,
} from '@/utils/typing/random';

// A drill's random test (plan 12.4b, D23; owner, 2026-12-29: "1a, 2a, 3a,
// 4a, 5a, 6a, write it"): groups of a lesson's keys on one line, made from
// a seed, so the same seed always gives the same test. Every group holds
// one of the lesson's new keys; capitals and marks go where writing puts
// them (12.4d: the backend's brackets and symbols too); no key comes twice
// in a row. A test is so many groups, or timed,
// growing as it's typed. The test is one stream of groups, drawn in order:
// change how a group is drawn and every seed's test changes, a shared
// address's too (`drills.test.ts` keeps one, so that's never by accident).

/**
 * How many keys a group has besides its mark (owner, 12.4b: 1a): 2 to 5,
 * most of them 3 or 4, as short words are. One is drawn from the list.
 */
const GROUP_LENGTHS = [2, 3, 3, 3, 4, 4, 4, 5] as const;

/**
 * How often a group brings in an earlier capital, and how often an earlier
 * mark (owner, 12.4b: 4a, "about one group in five"): one the lesson has,
 * taught before it, so it keeps getting practice.
 */
const EARLIER_CHANCE = 1 / 5;

/**
 * How often a group is a number in a lesson whose new keys are marks and
 * which has digits (owner, 12.4d: 4a, "about one chunk in five"), so the
 * digits keep getting practice after their lesson: `754+63`, `(6803)`.
 */
const NUMBER_CHANCE = 1 / 5;

/**
 * Marks that go between two of a group's keys, as in a word (`ki-e`,
 * `and/or`) or a sum (`a+b`, `8/2`; owner, 12.4d: 2a, 3a).
 */
const BETWEEN = new Set(["'", '-', '+', '=', '*', '/']);

/**
 * Marks that go around a group, either of a pair bringing both, when the
 * lesson has both (a lesson with only one puts it after the group); the
 * square and curly brackets since 12.4d (owner: 1a).
 */
const AROUND: Readonly<Record<string, readonly [string, string]>> = {
	'(': ['(', ')'],
	')': ['(', ')'],
	'[': ['[', ']'],
	']': ['[', ']'],
	'{': ['{', '}'],
	'}': ['{', '}'],
	'"': ['"', '"'],
};

/** Marks a number never takes (owner, 12.4d: 4a: `754'63` reads wrong). */
const NOT_WITH_NUMBERS = new Set(["'"]);

/**
 * A timed test's text reaches at least this many characters past the
 * cursor: more than the four widest lines a five-line window shows from
 * the caret's on (153 characters a line at 20 px across 1280 px, plan
 * 11g-3b), so the window never shows its end.
 */
export const TIMED_AHEAD = 800;

/**
 * How many characters a timed test starts with and gets each time it grows:
 * about two minutes at 160 words a minute.
 */
export const TIMED_CHUNK = 1600;

/** A lesson's keys, sorted by what a group does with them. */
interface LessonKeys {
	/** Every key, each once. */
	all: string[];
	/** The lowercase letters: what a group is made of. */
	letters: string[];
	/** The digits: a number, in a lesson with no letters or for a new one. */
	digits: string[];
	/** The keys it introduces, among `all`. */
	newKeys: string[];
	/** The capitals taught before it: one starts a group now and then. */
	earlierCapitals: string[];
	/** The marks taught before it: one follows a group now and then. */
	earlierMarks: string[];
}

/**
 * Whether a key is a lowercase letter.
 *
 * @param key - One key, e.g. `'é'`.
 * @returns `true` for a lowercase letter, of any alphabet.
 */
const isLetter = (key: string) => /^\p{Ll}/u.test(key);

/**
 * Whether a key is a capital.
 *
 * @param key - One key.
 * @returns `true` for an uppercase letter.
 */
const isCapital = (key: string) => /^\p{Lu}/u.test(key);

/**
 * Whether a key is a digit.
 *
 * @param key - One key.
 * @returns `true` for 0 to 9 (or another script's digit).
 */
const isDigit = (key: string) => /^\p{Nd}/u.test(key);

/**
 * Whether a key is a mark: neither a letter, a capital nor a digit.
 *
 * @param key - One key, e.g. `'('`.
 * @returns `true` for punctuation or a symbol.
 */
const isMark = (key: string) =>
	!isLetter(key) && !isCapital(key) && !isDigit(key);

/**
 * Whether two keys are the same key, a capital and its letter included.
 *
 * @param a - One key.
 * @param b - The other.
 * @returns `true` for `'b'` and `'B'`.
 */
const sameKey = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/**
 * Sorts a lesson's keys by what a group does with them; a key listed twice
 * counts once, a space not at all.
 *
 * @param lesson - The lesson's keys and new keys.
 * @returns The keys, sorted.
 */
function sortKeys({ keys, newKeys }: DrillKeys): LessonKeys {
	const all = [...new Set(splitGraphemes(keys.normalize('NFC')))].filter(
		(key) => key.trim() !== ''
	);
	const fresh = new Set(splitGraphemes(newKeys.normalize('NFC')));
	const earlier = all.filter((key) => !fresh.has(key));
	return {
		all,
		letters: all.filter(isLetter),
		digits: all.filter(isDigit),
		newKeys: all.filter((key) => fresh.has(key)),
		earlierCapitals: earlier.filter(isCapital),
		earlierMarks: earlier.filter(isMark),
	};
}

/**
 * Fills a group's empty places, left to right, each with a key not the
 * same as its neighbours.
 *
 * @param random - Where the numbers come from.
 * @param places - The group's places: a key already put there, or `null`.
 * @param body - The keys to fill with.
 * @returns The group's keys, in order.
 */
function fill(
	random: Random,
	places: readonly (string | null)[],
	body: readonly string[]
): string[] {
	const group: string[] = [];
	places.forEach((place, index) => {
		if (place !== null) {
			group.push(place);
			return;
		}
		const before = group[index - 1];
		const after = places[index + 1] ?? null;
		const fits = body.filter(
			(key) =>
				(before === undefined || !sameKey(key, before)) &&
				(after === null || !sameKey(key, after))
		);
		group.push(randomItem(random, fits.length > 0 ? fits : body));
	});
	// a key the same as the one before it, which only a lesson of one or
	// two letters can't avoid, is left out
	return group.filter(
		(key, index) => index === 0 || !sameKey(key, group[index - 1])
	);
}

/**
 * Puts a mark where writing puts it (owner, 12.4b: 3a; 12.4d: 1a, 2a, 3a):
 * `- ' + = * /` between two keys, `( ) [ ] { }` and `" "` around, and
 * `, . ; : ? ! %`, or any other mark, after.
 *
 * @param random - Where the numbers come from.
 * @param group - The group's keys.
 * @param mark - The mark.
 * @param keys - The lesson's keys, to tell whether it has a pair's both.
 * @returns The group with its mark, e.g. `'ki-e'`, `'"dei"'`, `'sec,'`,
 *   `'754+63'`.
 */
function placeMark(
	random: Random,
	group: readonly string[],
	mark: string,
	keys: LessonKeys
): string {
	const word = group.join('');
	const pair = Object.hasOwn(AROUND, mark) ? AROUND[mark] : null;
	if (pair !== null && pair.every((key) => keys.all.includes(key))) {
		return `${pair[0]}${word}${pair[1]}`;
	}
	if (BETWEEN.has(mark) && group.length >= 2) {
		const at = 1 + randomIndex(random, group.length - 1);
		return [...group.slice(0, at), mark, ...group.slice(at)].join('');
	}
	return `${word}${mark}`;
}

/**
 * Draws a test's next group (owner, 12.4b): one of the lesson's new keys
 * in it (2a), lowercase letters around it, or digits for a new digit, a
 * lesson with no letters, or now and then a new mark (12.4d: 4a; a number
 * is its digits alone, 12.4a: 5c); 2 to 5 keys (1a); a capital first, the
 * new one or now and then an earlier one (4a); then one mark at most, the
 * new one or now and then an earlier one, where writing puts it (3a), an
 * apostrophe never with a number; never the same key twice in a row (5a).
 *
 * @param random - Where the numbers come from: the test's, drawn in order.
 * @param keys - The lesson's keys, sorted; letters or digits among them.
 * @returns The group, e.g. `'Enlx;'`.
 */
function drawGroup(random: Random, keys: LessonKeys): string {
	const newKey =
		keys.newKeys.length > 0 ? randomItem(random, keys.newKeys) : null;
	const newMark = newKey !== null && isMark(newKey);
	// a number: for a new digit, a lesson with no letters, or now and then
	// a new mark a number can take (12.4d: 4a)
	const number =
		keys.letters.length === 0 ||
		(newKey !== null && isDigit(newKey)) ||
		(newMark &&
			!NOT_WITH_NUMBERS.has(newKey) &&
			keys.digits.length > 0 &&
			random() < NUMBER_CHANCE);
	const body = number ? keys.digits : keys.letters;
	const places: (string | null)[] = Array.from(
		{ length: randomItem(random, GROUP_LENGTHS) },
		() => null
	);

	// a capital first: the new one, or now and then one taught before (not
	// the new key's own, which would make a double)
	if (newKey !== null && isCapital(newKey)) {
		places[0] = newKey;
	} else if (
		!number &&
		keys.earlierCapitals.length > 0 &&
		random() < EARLIER_CHANCE
	) {
		const capitals = keys.earlierCapitals.filter(
			(capital) => newKey === null || !sameKey(capital, newKey)
		);
		if (capitals.length > 0) places[0] = randomItem(random, capitals);
	}
	// a new letter or digit anywhere the capital isn't
	if (newKey !== null && body.includes(newKey)) {
		const first = places[0] === null ? 0 : 1;
		places[first + randomIndex(random, places.length - first)] = newKey;
	}
	const group = fill(random, places, body);

	// one mark at most: the new one, or now and then one taught before (one
	// a number can take, for a number)
	let mark = newMark ? newKey : null;
	const earlierMarks = number
		? keys.earlierMarks.filter((key) => !NOT_WITH_NUMBERS.has(key))
		: keys.earlierMarks;
	if (mark === null && earlierMarks.length > 0 && random() < EARLIER_CHANCE) {
		mark = randomItem(random, earlierMarks);
	}
	return mark === null ? group.join('') : placeMark(random, group, mark, keys);
}

/**
 * A seed's test as a stream: each call gives its next group, the same
 * groups in the same order for the same seed.
 *
 * @param lesson - The lesson's keys and new keys.
 * @param seed - The test's seed.
 * @returns The stream, or `null` for a lesson with no letter or digit
 *   (none of the twenty): no group can be made of it.
 */
function groupStream(lesson: DrillKeys, seed: number): (() => string) | null {
	const keys = sortKeys(lesson);
	if (keys.letters.length === 0 && keys.digits.length === 0) return null;
	const random = seededRandom(seed);
	return () => drawGroup(random, keys);
}

/**
 * A stream's next groups, as many as reach a length.
 *
 * @param next - The stream.
 * @param characters - How many characters they reach, at least.
 * @returns The groups, one space between, the last one the one that
 *   reaches it.
 */
function textReaching(next: () => string, characters: number): string {
	let text = next();
	while (text.length < characters) text += ` ${next()}`;
	return text;
}

/**
 * A random test of so many groups (plan 12.4b: 6a; the choices on the page
 * are 12.4c's): the lesson's keys, on one line, typed as one segment.
 *
 * @param lesson - The lesson's keys and new keys, a `DrillLesson`'s or a
 *   built-in one's.
 * @param seed - The test's seed: the same seed, the same test.
 * @param groups - How many groups.
 * @returns The test, one space between groups, e.g. `'ai elh djfe …'`; an
 *   empty text for a lesson with no letter or digit.
 */
export function drillText(
	lesson: DrillKeys,
	seed: number,
	groups: number
): string {
	const next = groupStream(lesson, seed);
	if (next === null) return '';
	return Array.from({ length: groups }, () => next()).join(' ');
}

/**
 * A timed random test's text to start with (plan 12.4b: 6a): the first
 * groups of the seed's test, as many as reach `TIMED_CHUNK` characters.
 * `growTimedDrill` adds the next ones as it's typed.
 *
 * @param lesson - The lesson's keys and new keys.
 * @param seed - The test's seed.
 * @returns The text, the same as `drillText` with that many groups; empty
 *   for a lesson with no letter or digit.
 */
export function timedDrillText(lesson: DrillKeys, seed: number): string {
	const next = groupStream(lesson, seed);
	return next === null ? '' : textReaching(next, TIMED_CHUNK);
}

/**
 * Grows a timed random test as it's typed (plan 12.4b, with 12.2b's
 * `extendRun`), so it never runs out: once fewer than `TIMED_AHEAD`
 * characters are left, the seed's next groups are added, `TIMED_CHUNK`
 * characters of them. Its text must be the seed's test: its words are
 * the groups already there (a group has no space in it), and the stream
 * draws them again to reach the next.
 *
 * @param run - The run of a timed test (`timedDrillText`'s text, grown or
 *   not).
 * @param lesson - The lesson's keys and new keys.
 * @param seed - The test's seed.
 * @returns The run with more text, nothing else changed; the same run when
 *   enough is left, when it's finished, or when it has no time limit (a
 *   test of so many groups never grows).
 */
export function growTimedDrill(
	run: RunState,
	lesson: DrillKeys,
	seed: number
): RunState {
	if (run.status === 'finished' || run.options.timeLimitMs === undefined) {
		return run;
	}
	if (run.prepared.graphemes.length - run.index >= TIMED_AHEAD) return run;
	const next = groupStream(lesson, seed);
	if (next === null) return run;

	// the groups already there, drawn again and left: the stream is one
	// sequence, so the test is the same however often it grew
	for (let shown = run.prepared.words.length; shown > 0; shown -= 1) next();
	return extendRun(run, textReaching(next, TIMED_CHUNK));
}
