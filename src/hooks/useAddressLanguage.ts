import { useLayoutEffect } from 'react';
import { useLocation } from 'react-router-dom';

// the instance itself, not useTranslation()'s i18n: that one is a new object
// after each language change, and as a dependency it would run this effect
// in the middle of the language menu's switch, before the address has moved
import i18n from '@/i18n/config';
import { languageFromAddress } from '@/i18n/languageAddress';

/**
 * Keeps the UI in the address's language on the pages that have an address
 * per language (`/` in English, `/fr/` in French: plan 4.6, CK), whenever the
 * address moves: Back, Forward, a link. The first load needs nothing: the
 * language detector reads the address first (`config.ts`), and the language
 * menu changes the language itself before it moves (`useLanguageSwitch`).
 * Pages with one address are left in the visitor's language. Call it once,
 * in the app's layout, inside the router.
 *
 * A layout effect, so the new language is drawn before the browser paints
 * the page: an ordinary effect would show it in the old one first.
 */
export function useAddressLanguage() {
	const { pathname } = useLocation();

	useLayoutEffect(() => {
		const language = languageFromAddress(pathname);
		if (language && language !== i18n.resolvedLanguage) {
			void i18n.changeLanguage(language);
		}
	}, [pathname]);
}
