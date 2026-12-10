import { useTranslation } from 'react-i18next';
import { NavigationType, useLocation, useNavigate } from 'react-router-dom';

import { languageFromAddress, localePath } from '@/i18n/languageAddress';
import type { Language } from '@/i18n/types';

/**
 * The navigation state the language menu's switch leaves, read back by
 * `isLanguageSwitch`.
 */
const LANGUAGE_SWITCH_STATE = { languageSwitch: true } as const;

/**
 * What the language menus do with a language the visitor picks: translate
 * the page in place, and on a page with an address per language (`/`,
 * `/fr/`: plan 4.6, CK), move to that language's address too, so a reload,
 * a bookmark or a shared link shows it again. Pages with one address only
 * change language; i18next saves the pick either way.
 *
 * @returns A function that switches to the language it's given.
 */
export function useLanguageSwitch() {
	const { i18n } = useTranslation();
	const { pathname, search, hash } = useLocation();
	const navigate = useNavigate();

	return (language: Language) => {
		// first, so the page is never drawn in the old language at the new
		// address
		void i18n.changeLanguage(language);

		if (!languageFromAddress(pathname)) return;
		const address = localePath(pathname, language);
		if (address === pathname) return;

		// In place of the old address, not after it: the same page in another
		// language, as before there were addresses per language, so Back
		// doesn't step through languages. The state tells the menu, the scroll
		// and the focus to stay as they are (`isLanguageSwitch`).
		navigate(
			{ pathname: address, search, hash },
			{ replace: true, state: LANGUAGE_SWITCH_STATE }
		);
	};
}

/**
 * Whether the latest navigation was the language menu's switch: the same
 * page at another language's address. Whatever acts on a navigation as on a
 * new page (closing the mobile menu, moving focus to the heading) skips it.
 *
 * @param state - The location's state (`useLocation().state`).
 * @param navigationType - How the location was reached
 * (`useNavigationType()`).
 * @returns `true` only for the switch itself: Back or Forward to the entry
 * it left (a POP with the same state) is a move like any other.
 */
export function isLanguageSwitch(
	state: unknown,
	navigationType: NavigationType
): boolean {
	return (
		navigationType === NavigationType.Replace &&
		typeof state === 'object' &&
		state !== null &&
		'languageSwitch' in state &&
		state.languageSwitch === LANGUAGE_SWITCH_STATE.languageSwitch
	);
}
