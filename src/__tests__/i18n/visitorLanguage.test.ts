import { describe, expect, it } from 'vitest';

import { DEFAULT_LANGUAGE } from '@/i18n/languages';
import { visitorLanguage } from '@/i18n/visitorLanguage';

// The visitor's own language, as they arrive: the one saved last, else the
// browser's first that the app has (plan 4.6, CK)

describe('visitorLanguage', () => {
	it('takes the language saved last', () => {
		expect(visitorLanguage('fr', ['en-US'])).toBe('fr');
	});

	it("takes the browser's when nothing is saved", () => {
		expect(visitorLanguage(null, ['fr-CA', 'en-US'])).toBe('fr');
	});

	it("skips the browser's languages the app doesn't have", () => {
		expect(visitorLanguage(null, ['de-DE', 'fr-CA'])).toBe('fr');
	});

	it("skips a saved value that isn't a language of the app", () => {
		expect(visitorLanguage('xx', ['fr-CA'])).toBe('fr');
	});

	it('reads codes in any case', () => {
		expect(visitorLanguage(null, ['FR-ca'])).toBe('fr');
	});

	it('gives the default language when none matches', () => {
		expect(visitorLanguage(null, ['de-DE'])).toBe(DEFAULT_LANGUAGE);
		expect(visitorLanguage(null, [])).toBe(DEFAULT_LANGUAGE);
	});
});
