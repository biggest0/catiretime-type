import { describe, expect, it } from 'vitest';

import type { TextSegment } from '@/types/typingTypes';
import { cleanSegmentText, prepareText } from '@/utils/typing/prepareText';

describe('cleanSegmentText', () => {
	it('gives one é however it was encoded (NFC)', () => {
		const composed = 'caf\u00e9';
		// "e" followed by the combining acute accent: the same word on screen
		const decomposed = 'cafe\u0301';

		expect(cleanSegmentText(decomposed)).toBe(composed);
		expect(cleanSegmentText(composed)).toBe(composed);
	});

	it.each([
		['a soft hyphen', '\u00ad'],
		['a zero-width space', '\u200b'],
		['a word joiner', '\u2060'],
		['a byte order mark', '\ufeff'],
		['a left-to-right mark', '\u200e'],
		['a right-to-left mark', '\u200f'],
	])('removes %s, which nobody can see or type', (_name, invisible) => {
		expect(cleanSegmentText(`chat${invisible}eau`)).toBe('chateau');
	});

	it('removes an invisible character before joining a letter and its accent', () => {
		// a soft hyphen between "e" and its accent would keep them apart
		expect(cleanSegmentText('cafe\u00ad\u0301')).toBe('caf\u00e9');
	});

	it('keeps the joiner that makes an emoji family one character', () => {
		const family = '\u{1F468}\u200d\u{1F469}\u200d\u{1F467}';

		expect(cleanSegmentText(`a ${family}`)).toBe(`a ${family}`);
	});

	it('turns each run of spaces, tabs and line breaks into one space', () => {
		expect(cleanSegmentText('one  two\tthree\n\nfour \r\n five')).toBe(
			'one two three four five'
		);
	});

	it.each([
		['a no-break space', '\u00a0'],
		['a narrow no-break space', '\u202f'],
	])('keeps %s, as French typography puts before a colon', (_name, noBreak) => {
		expect(cleanSegmentText(`mot${noBreak}:`)).toBe(`mot${noBreak}:`);
		// in a run with ordinary spaces, the no-break one is what stays
		expect(cleanSegmentText(`mot \t${noBreak} :`)).toBe(`mot${noBreak}:`);
	});

	it.each([
		['a thin space', '\u2009'],
		['an em space', '\u2003'],
		['an ideographic space', '\u3000'],
	])('turns %s into a plain space', (_name, space) => {
		expect(cleanSegmentText(`one${space}two`)).toBe('one two');
	});

	it('trims both ends, no-break spaces included', () => {
		expect(cleanSegmentText(' \u00a0 text \n')).toBe('text');
	});

	it('gives an empty string for a segment of only whitespace', () => {
		expect(cleanSegmentText(' \t\n\u00a0')).toBe('');
	});
});

/**
 * A segment, as a text arrives from the backend.
 *
 * @param text - Its text.
 * @param breakAfter - What follows it; the end by default.
 * @returns The segment.
 */
const segment = (
	text: string,
	breakAfter: TextSegment['breakAfter'] = 'end'
): TextSegment => ({ text, breakAfter });

/**
 * Prepares a text in exact typography: what the first tests check doesn't
 * depend on the mode.
 *
 * @param segments - The segments to prepare.
 * @returns The prepared text.
 */
const prepare = (segments: TextSegment[]) => prepareText(segments, 'exact');

/**
 * The prepared text as one string, to read a test's result at a glance.
 *
 * @param segments - The segments to prepare.
 * @returns Its graphemes joined.
 */
const joined = (segments: TextSegment[]) =>
	prepare(segments).graphemes.join('');

describe('prepareText', () => {
	it('splits a text into the characters a reader sees', () => {
		const flag = '\u{1F1E8}\u{1F1E6}';
		const family = '\u{1F468}\u200d\u{1F469}\u200d\u{1F467}';

		const { graphemes } = prepare([segment(`cafe\u0301 ${flag} ${family}`)]);

		// "é" sent as "e" and an accent, a flag (two code points) and a family
		// (five) are one character each
		expect(graphemes).toEqual([
			'c',
			'a',
			'f',
			'\u00e9',
			' ',
			flag,
			' ',
			family,
		]);
	});

	it('joins the segments with a break, recorded with its kind', () => {
		const prepared = prepare([
			segment('ab', 'line'),
			segment('cd', 'paragraph'),
			segment('ef'),
		]);

		expect(prepared.graphemes.join('')).toBe('ab\ncd\nef');
		expect(prepared.breaks).toEqual([
			{ index: 2, kind: 'line' },
			{ index: 5, kind: 'paragraph' },
		]);
	});

	it.each(['line', 'paragraph', 'end'] as const)(
		'never ends on a break, even when the last segment says %s',
		(breakAfter) => {
			const prepared = prepare([
				segment('ab', 'line'),
				segment('cd', breakAfter),
			]);

			expect(prepared.graphemes.join('')).toBe('ab\ncd');
			expect(prepared.breaks).toEqual([{ index: 2, kind: 'line' }]);
		}
	);

	it('turns an empty segment into a paragraph break, as a blank line between stanzas', () => {
		const prepared = prepare([
			segment('line one', 'line'),
			segment(' ', 'line'),
			segment('line two'),
		]);

		expect(prepared.graphemes.join('')).toBe('line one\nline two');
		expect(prepared.breaks).toEqual([{ index: 8, kind: 'paragraph' }]);
	});

	it('adds nothing for empty segments at either end', () => {
		const prepared = prepare([
			segment('', 'paragraph'),
			segment('text', 'line'),
			segment('\t'),
		]);

		expect(prepared.graphemes.join('')).toBe('text');
		expect(prepared.breaks).toEqual([]);
	});

	it("keeps two texts apart when 'end' comes before the last segment", () => {
		const prepared = prepare([segment('first'), segment('second')]);

		expect(prepared.graphemes.join('')).toBe('first\nsecond');
		expect(prepared.breaks).toEqual([{ index: 5, kind: 'paragraph' }]);
	});

	it('gives an empty text for no segments, or only empty ones', () => {
		const empty = { graphemes: [], breaks: [], words: [] };

		expect(prepare([])).toEqual(empty);
		expect(prepare([segment(' ', 'line'), segment('')])).toEqual(empty);
	});

	it('cleans each segment first', () => {
		expect(
			joined([segment('  two  spaces ', 'line'), segment('soft\u00adhyphen')])
		).toBe('two spaces\nsofthyphen');
	});

	it('finds the words, without the spaces and breaks between them', () => {
		// t o _ b e ↵ o r
		const { words } = prepare([segment('to be', 'line'), segment('or')]);

		expect(words).toEqual([
			{ start: 0, end: 2 },
			{ start: 3, end: 5 },
			{ start: 6, end: 8 },
		]);
	});

	it('counts French punctuation after a no-break space as a word of its own', () => {
		const prepared = prepare([segment('mot\u00a0:')]);

		expect(prepared.graphemes).toEqual(['m', 'o', 't', '\u00a0', ':']);
		expect(prepared.words).toEqual([
			{ start: 0, end: 3 },
			{ start: 4, end: 5 },
		]);
	});
});

describe('prepareText in relaxed typography (plan 8.2c)', () => {
	/**
	 * One segment prepared in relaxed typography, as one string.
	 *
	 * @param text - The segment's text.
	 * @returns What is typed.
	 */
	const relaxed = (text: string) =>
		prepareText([segment(text)], 'relaxed').graphemes.join('');

	it.each([
		['the ellipsis', 'Enfin\u2026', 'Enfin...'],
		['œ', 'cœur', 'coeur'],
		['æ', 'ex æquo', 'ex aequo'],
		['Œ before a lowercase letter', 'Œuvre', 'Oeuvre'],
		['Œ in a word in capitals', 'ŒUVRE', 'OEUVRE'],
		['Æ before a lowercase letter', 'Æsop', 'Aesop'],
		['Æ in a word in capitals', 'ÆSOP', 'AESOP'],
	])('shows %s as what is typed', (_name, written, typed) => {
		expect(relaxed(written)).toBe(typed);
	});

	it('changes nothing in exact typography', () => {
		const written = 'Enfin\u2026 cœur, ex æquo, Œuvre, ŒUVRE, Æsop';

		expect(prepareText([segment(written)], 'exact').graphemes.join('')).toBe(
			written
		);
	});

	it('gives each expanded letter its own character, and the words follow', () => {
		const prepared = prepareText([segment('cœur battant')], 'relaxed');

		expect(prepared.graphemes.slice(0, 5)).toEqual(['c', 'o', 'e', 'u', 'r']);
		expect(prepared.words).toEqual([
			{ start: 0, end: 5 },
			{ start: 6, end: 13 },
		]);
	});
});
