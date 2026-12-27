import { describe, expect, it } from 'vitest';

import { PRACTICE_TEXTS } from '@/constants/practiceTexts';
import { LANGUAGES } from '@/i18n/languages';
import { cleanSegmentText, prepareText } from '@/utils/typing/prepareText';
import { textLength } from '@/utils/typing/textLength';

const CODES = LANGUAGES.map(({ code }) => code);

/** Every text in one language, with its number, for `it.each`. */
const inLanguage = (code: (typeof CODES)[number]) =>
	PRACTICE_TEXTS.map(({ id, segments }) => ({ id, segments: segments[code] }));

describe('PRACTICE_TEXTS', () => {
	it('has twenty texts, numbered 1 to 20 (owner, 11g)', () => {
		expect(PRACTICE_TEXTS.map(({ id }) => id)).toEqual(
			Array.from({ length: 20 }, (_, index) => index + 1)
		);
	});

	it.each(CODES)('has twenty different texts in %s', (code) => {
		const firsts = new Set(
			inLanguage(code).map(({ segments }) => segments[0].text)
		);

		expect(firsts.size).toBe(20);
	});

	it.each(CODES)(
		'has every text in %s already clean (the cleaning changes nothing)',
		(code) => {
			for (const { segments } of inLanguage(code)) {
				for (const { text } of segments) {
					expect(cleanSegmentText(text)).toBe(text);
				}
			}
		}
	);

	it.each(CODES)('has two paragraphs in each text in %s', (code) => {
		for (const { segments } of inLanguage(code)) {
			const { breaks } = prepareText(segments, 'relaxed');

			expect(breaks.map(({ kind }) => kind)).toEqual(['paragraph']);
		}
	});

	it.each(CODES)(
		'makes each text in %s about a minute at 45 words a minute (40 to 65 words)',
		(code) => {
			for (const { id, segments } of inLanguage(code)) {
				const { words } = textLength(prepareText(segments, 'relaxed'));

				expect({ id, words: words >= 40 && words <= 65 }).toEqual({
					id,
					words: true,
				});
			}
		}
	);

	it.each(CODES)(
		'prints apostrophes and quotes curly in %s, as printed texts do',
		(code) => {
			for (const { id, segments } of inLanguage(code)) {
				const straight = segments.filter(({ text }) => /['"]/.test(text));

				expect({ id, straight }).toEqual({ id, straight: [] });
			}
		}
	);
});
