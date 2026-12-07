import { useTranslation } from 'react-i18next';

import { DEFAULT_LANGUAGE, LANGUAGES } from '@/i18n/languages';
import type { Language } from '@/i18n/types';

/**
 * The UI's current language, as a code from `LANGUAGES`. Re-renders the
 * component when it changes. Links and redirects to a page with an address
 * per language pass it to `localePath()`, so a visitor reading French stays
 * at the French addresses (plan 4.6, CK):
 * `<Link to={localePath(PAGE_ROUTES.HOME, language)}>`.
 *
 * @returns The language, e.g. `'fr'`; the default language if i18n hasn't
 *   settled on one from the list.
 */
export function useLanguage(): Language {
	const { i18n } = useTranslation();

	return (
		LANGUAGES.find(({ code }) => code === i18n.resolvedLanguage)?.code ??
		DEFAULT_LANGUAGE
	);
}
