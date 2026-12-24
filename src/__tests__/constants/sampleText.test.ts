import { describe, expect, it } from 'vitest';

import { SAMPLE_TEXT } from '@/constants/sampleText';
import { LANGUAGES } from '@/i18n/languages';
import { cleanSegmentText, prepareText } from '@/utils/typing/prepareText';

describe('SAMPLE_TEXT', () => {
	it.each(LANGUAGES.map(({ code }) => code))(
		'has a text in %s, already clean (the cleaning changes nothing)',
		(code) => {
			const segments = SAMPLE_TEXT[code];

			expect(segments.length).toBeGreaterThan(0);
			for (const { text } of segments) {
				expect(cleanSegmentText(text)).toBe(text);
			}
		}
	);

	it.each(LANGUAGES.map(({ code }) => code))(
		'has two paragraphs in %s',
		(code) => {
			const { breaks } = prepareText(SAMPLE_TEXT[code], 'relaxed');

			expect(breaks.map(({ kind }) => kind)).toEqual(['paragraph']);
		}
	);
});
