import i18n from 'i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import { initReactI18next } from 'react-i18next';

import { UI_LANGUAGE } from '@/constants/keys';
import enCommon from '@/i18n/en/common.json';
import frCommon from '@/i18n/fr/common.json';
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
// value the app never wrote) leaves this tab as it is.
window.addEventListener('storage', (event) => {
	if (event.key !== UI_LANGUAGE) return;

	const language = LANGUAGES.find(({ code }) => code === event.newValue);
	if (language && language.code !== i18n.resolvedLanguage) {
		void i18n.changeLanguage(language.code);
	}
});

/**
 * The app's single i18next instance. Importing this module initialises it,
 * so import it once, at startup. Components read translations through
 * react-i18next's `useTranslation()`, not through this object.
 */
i18n
	.use(LanguageDetector)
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
			// a language the visitor picked earlier wins over the browser's
			order: ['localStorage', 'navigator'],
			lookupLocalStorage: UI_LANGUAGE,
			// remember the language each time it changes
			caches: ['localStorage'],
		},
	});

export default i18n;
