import { describe, expect, it } from 'vitest';

import { cleanSegmentText } from '@/utils/typing/prepareText';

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
