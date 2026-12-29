import type { Ref } from 'react';

import { ThemeToggle } from '@/components/common/theme/ThemeToggle';
import { UserAccountIcon } from '@/components/common/user/UserAccountIcon';
import { AppTitle } from '@/components/layout/navBar/AppTitle';
import { HamburgerButton } from '@/components/layout/navBar/HamburgerButton';
import { LanguageSwitcherDesktop } from '@/components/layout/navBar/LanguageSwitcherDesktop';

interface DesktopNavigationProps {
	menuOpen: boolean;
	onMenuToggle: () => void;
	menuButtonRef?: Ref<HTMLButtonElement>;
}

/**
 * The header's top row from the `md` breakpoint (768px) up: the menu
 * button on the left (owner, 0.7.1: where the house icon was, as on a
 * phone), the wordmark centred, and the language menu, theme toggle and
 * account icon on the right.
 *
 * @param props.menuOpen - Whether the menu is open.
 * @param props.onMenuToggle - Opens or closes it.
 * @param props.menuButtonRef - Passed to the menu button, so the menu can
 *   give focus back to it.
 * @returns The desktop row, hidden on small screens.
 */
export function DesktopNavigation({
	menuOpen,
	onMenuToggle,
	menuButtonRef,
}: DesktopNavigationProps) {
	// min-h-8.5 (34px): the wordmark is positioned absolutely, so it doesn't
	// stretch the row; without it the row is as tall as its 24px icons and
	// the 48px wordmark runs into the line under the row.
	return (
		<div className="hidden min-h-8.5 w-full items-center justify-between md:flex">
			<HamburgerButton
				ref={menuButtonRef}
				isOpen={menuOpen}
				onClick={onMenuToggle}
			/>
			<AppTitle variant="desktop" />
			<div className="flex items-center gap-4 text-muted-foreground">
				<LanguageSwitcherDesktop />
				<ThemeToggle />
				<UserAccountIcon />
			</div>
		</div>
	);
}
