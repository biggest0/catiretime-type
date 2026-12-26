import { describe, expect, it } from 'vitest';

import { dateText } from '@/utils/format/dateText';

// noon UTC: the same day in nearly every time zone, so the test doesn't
// depend on the machine's (the date is the visitor's own, as a moment)
const ISO = '2026-03-27T12:00:00.000Z';

describe('dateText', () => {
	it("writes a date in the page's language, as Intl writes it", () => {
		for (const language of ['en', 'fr'] as const) {
			expect(dateText(ISO, language)).toBe(
				new Intl.DateTimeFormat(language, { dateStyle: 'medium' }).format(
					new Date(ISO)
				)
			);
		}
	});

	it('writes the month in words, the day and the year', () => {
		expect(dateText(ISO, 'en')).toBe('Mar 27, 2026');
		expect(dateText(ISO, 'fr')).toBe('27 mars 2026');
	});

	it('gives nothing for a date that is none', () => {
		expect(dateText('not a date', 'en')).toBeNull();
		expect(dateText('', 'fr')).toBeNull();
	});
});
