import i18n from 'i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import { initReactI18next } from 'react-i18next';

import { UI_LANGUAGE } from '@/constants/keys';
import { languageFromAddress } from '@/i18n/languageAddress';
import { DEFAULT_LANGUAGE, LANGUAGES } from '@/i18n/languages';
import { resources } from '@/i18n/resources';
import type { Language } from '@/i18n/types';
import { visitorLanguage } from '@/i18n/visitorLanguage';

/**
 * The visitor's own language as they arrived: the one they read in last,
 * else the browser's. Read here, before `init()` saves the address's
 * language over the saved one (on `/`, English). The line offering visitors
 * their language compares it with the page's (`LanguageSuggestion`; plan
 * 4.6, CK).
 */
export const VISITOR_LANGUAGE: Language = visitorLanguage(
	readSavedLanguage(),
	navigator.languages
);

/**
 * The language saved last, without throwing when storage is blocked.
 *
 * @returns The saved value, or `null`.
 */
function readSavedLanguage(): string | null {
	try {
		return localStorage.getItem(UI_LANGUAGE);
	} catch {
		return null;
	}
}

// Keep <html lang> in step with the UI language: screen readers pick their
// pronunciation from it. Listening before init() also catches the first
// language, which init() sets right away.
i18n.on('languageChanged', (language) => {
	document.documentElement.lang = language;
});

// Follow the language picked in another tab, as the theme does. The browser
// sends `storage` to every other tab of the site when one saves a value.
// Only a language from the list counts: anything else (the key removed, a
// value the app never wrote) leaves this tab as it is. A page whose address
// has a language keeps it: `/` stays English (plan 4.6, CK).
window.addEventListener('storage', (event) => {
	if (event.key !== UI_LANGUAGE) return;
	if (languageFromAddress(window.location.pathname)) return;

	const language = LANGUAGES.find(({ code }) => code === event.newValue);
	if (language && language.code !== i18n.resolvedLanguage) {
		void i18n.changeLanguage(language.code);
	}
});

// On a page with an address per language, the address decides: `/fr/` is
// French and `/` English, whatever was saved or the browser asks for (plan
// 4.6, CK). i18next's own `path` detector can't say so: it reads a folder,
// and the default language has none.
const languageDetector = new LanguageDetector();
languageDetector.addDetector({
	name: 'address',
	lookup: () => languageFromAddress(window.location.pathname) ?? undefined,
});

/**
 * The app's single i18next instance. Importing this module initialises it,
 * so import it once, at startup. Components read translations through
 * react-i18next's `useTranslation()`, not through this object.
 */
i18n
	.use(languageDetector)
	.use(initReactI18next)
	.init({
		resources,
		supportedLngs: LANGUAGES.map(({ code }) => code),
		// a key missing in French, or a language the app doesn't support,
		// shows the default language's text (English)
		fallbackLng: DEFAULT_LANGUAGE,
		defaultNS: 'common',
		ns: ['common'],
		// React already escapes the text it renders; escaping here as well would
		// show entities such as &amp; on screen
		interpolation: { escapeValue: false },
		detection: {
			// the address's language first, where it has one; then the language
			// the visitor read in last, then the browser's
			order: ['address', 'localStorage', 'navigator'],
			lookupLocalStorage: UI_LANGUAGE,
			// remember the language each time it changes, the address's too: the
			// language a visitor last read in is theirs on the pages with one
			// address
			caches: ['localStorage'],
		},
	});

export default i18n;
