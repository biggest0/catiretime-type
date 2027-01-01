import { useRef, useState } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';

import { DesktopNavigation } from '@/components/layout/navBar/DesktopNavigation';
import { MobileMenu } from '@/components/layout/navBar/MobileMenu';
import { MobileNavigation } from '@/components/layout/navBar/MobileNavigation';
import { isLanguageSwitch } from '@/hooks/useLanguageSwitch';

/** Tailwind's `md` breakpoint (48rem, 768px), where the two rows swap. */
const MD_UP = '(min-width: 48rem)';

/**
 * The header's top row, the brand row: the desktop or the mobile version,
 * depending on the screen width (each hides itself at the other size), each
 * starting with the menu button (owner, 0.7.1), and the menu, whose open
 * state lives here. `relative` is the anchor for the desktop wordmark, which
 * is centred on the whole row; the line under the row is the header's
 * bottom edge, or, on a page that fills the bar under it (`PageBarSlot`),
 * the line between the two (the bar has none, 12.5j-2).
 *
 * @returns The top row and the menu.
 */
export function NavBar() {
	const location = useLocation();
	const navigationType = useNavigationType();
	const [menuOpen, setMenuOpen] = useState(false);
	// the menu gives focus back to the button shown when it closes
	const wideMenuButtonRef = useRef<HTMLButtonElement>(null);
	const phoneMenuButtonRef = useRef<HTMLButtonElement>(null);

	// Any navigation closes the menu: a link in it (even to the current page,
	// which still gets a new location key), Back or Forward. Not the language
	// row's switch: the same page at another language's address, so the menu
	// stays, now in that language (plan 4.6, CK). Adjusted while rendering,
	// as React's docs recommend over an effect ("You Might Not Need an
	// Effect": adjusting state when a prop changes). The menu no longer
	// closes when the window reaches md (K39, until 0.7.1): both rows have
	// its button now, so its panel shows at every width.
	const [menuLocationKey, setMenuLocationKey] = useState(location.key);
	if (location.key !== menuLocationKey) {
		setMenuLocationKey(location.key);
		if (!isLanguageSwitch(location.state, navigationType)) setMenuOpen(false);
	}

	const toggleMenu = () => setMenuOpen(!menuOpen);

	/**
	 * The menu button shown now: the window may have crossed md while the
	 * menu was open, hiding the one that opened it.
	 *
	 * @returns The desktop row's button from md, else the mobile row's.
	 */
	const shownMenuButton = () =>
		window.matchMedia(MD_UP).matches
			? wideMenuButtonRef.current
			: phoneMenuButtonRef.current;

	// A <div>, not a <nav>: the row holds the brand and controls, not a list
	// of links. The menu's section links are the page's one unnamed
	// navigation landmark, so screen readers never list two.
	return (
		<div className="relative z-20 flex w-full items-center justify-between border-b-2 border-border-subtle py-3 transition-colors duration-200">
			<DesktopNavigation
				menuOpen={menuOpen}
				onMenuToggle={toggleMenu}
				menuButtonRef={wideMenuButtonRef}
			/>
			<MobileNavigation
				menuOpen={menuOpen}
				onMenuToggle={toggleMenu}
				menuButtonRef={phoneMenuButtonRef}
			/>
			<MobileMenu
				isOpen={menuOpen}
				onClose={() => setMenuOpen(false)}
				menuButton={shownMenuButton}
			/>
		</div>
	);
}
