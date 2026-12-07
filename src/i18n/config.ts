import i18n from 'i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import { initReactI18next } from 'react-i18next';

import { UI_LANGUAGE } from '@/constants/keys';
import enCommon from '@/i18n/en/common.json';
import frCommon from '@/i18n/fr/common.json';
import { languageFromAddress } from '@/i18n/languageAddress';
import { DEFAULT_LANGUAGE, LANGUAGES } from '@/i18n/languages';

/**
 * Every translation, by language, then namespace. The app has one: `common`.
 * One entry per language in `LANGUAGES`.
 */
const resources = {
	en: { common: enCommon },
	fr: { common: frCommon },
} as const;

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
