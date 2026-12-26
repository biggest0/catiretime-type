import { describe, expect, it } from 'vitest';

import { SAMPLE_TEXTS } from '@/constants/sampleText';
import { LANGUAGES } from '@/i18n/languages';
import { cleanSegmentText, prepareText } from '@/utils/typing/prepareText';

const CODES = LANGUAGES.map(({ code }) => code);

describe('SAMPLE_TEXTS', () => {
	it.each(CODES)(
		'has two backup texts in %s, different ones (owner, 11e)',
		(code) => {
			const [first, second] = SAMPLE_TEXTS[code];

			expect(SAMPLE_TEXTS[code]).toHaveLength(2);
			expect(second[0].text).not.toBe(first[0].text);
		}
	);

	it.each(CODES)(
		'has every text in %s already clean (the cleaning changes nothing)',
		(code) => {
			for (const segments of SAMPLE_TEXTS[code]) {
				expect(segments.length).toBeGreaterThan(0);
				for (const { text } of segments) {
					expect(cleanSegmentText(text)).toBe(text);
				}
			}
		}
	);

	it.each(CODES)('has two paragraphs in each text in %s', (code) => {
		for (const segments of SAMPLE_TEXTS[code]) {
			const { breaks } = prepareText(segments, 'relaxed');

			expect(breaks.map(({ kind }) => kind)).toEqual(['paragraph']);
		}
	});
});
