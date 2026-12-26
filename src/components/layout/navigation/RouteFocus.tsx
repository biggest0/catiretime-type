import { useEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';

import { isLanguageSwitch } from '@/hooks/useLanguageSwitch';
import { isInPageNavigation } from '@/utils/a11y/inPageNavigation';
import { focusPageStart } from '@/utils/a11y/pageFocus';

/**
 * Moves keyboard focus to the new page's heading after every navigation, as
 * a full page load would reset it. Without it, focus stays on the link that
 * was followed (often in the footer, now off screen) and a screen reader
 * says nothing: the visitor can't tell the page changed. The first load is
 * left alone, so Tab starts at the top, on the skip link, and so is the
 * language menu's switch (the same page in another language: focus stays in
 * the menu), and so is a navigation the page handles itself (a filter or a
 * page of a list: `IN_PAGE_NAVIGATION`, plan 11f). Render it once, inside
 * the router.
 *
 * @returns Nothing visible.
 */
export function RouteFocus() {
	const location = useLocation();
	const navigationType = useNavigationType();
	// the key of the page focus was last moved for; at first, the one the
	// app opened on
	const focusedKey = useRef(location.key);

	useEffect(() => {
		// the same page: the first load (and StrictMode's repeat of it)
		if (focusedKey.current === location.key) return;
		focusedKey.current = location.key;

		// the same page at another language's address (plan 4.6, CK)
		if (isLanguageSwitch(location.state, navigationType)) return;
		// the page moves focus itself (plan 11f)
		if (isInPageNavigation(location.state)) return;

		focusPageStart();
	}, [location.key, location.state, navigationType]);

	return null;
}
