import { DEFAULT_LANGUAGE, LANGUAGES } from '@/i18n/languages';
import type { Language } from '@/i18n/types';

/**
 * The visitor's own language: the one saved last, else the first of the
 * browser's that the app has (a region is ignored: `fr-CA` is French). The
 * line offering a visitor their language compares it with the page's (plan
 * 4.6, CK); `config.ts` reads it as the visitor arrives.
 *
 * @param saved - The language saved last (`UI_LANGUAGE`), if any.
 * @param browserLanguages - The browser's languages, in its order
 *   (`navigator.languages`).
 * @returns A language of the app. Example: `(null, ['de-DE', 'fr-CA'])` →
 *   `'fr'`; the default language when none matches.
 */
export function visitorLanguage(
	saved: string | null,
	browserLanguages: readonly string[]
): Language {
	for (const code of [saved, ...browserLanguages]) {
		if (!code) continue;

		// the language part, without a region: `fr-CA` → `fr`
		const [language] = code.toLowerCase().split('-');
		const match = LANGUAGES.find((entry) => entry.code === language);
		if (match) return match.code;
	}
	return DEFAULT_LANGUAGE;
}
