import type { Ref } from 'react';

import { UserAccountIcon } from '@/components/common/user/UserAccountIcon';
import { AppTitle } from '@/components/layout/navBar/AppTitle';
import { HamburgerButton } from '@/components/layout/navBar/HamburgerButton';

interface MobileNavigationProps {
	menuOpen: boolean;
	onMenuToggle: () => void;
	menuButtonRef?: Ref<HTMLButtonElement>;
}

/**
 * The header's top row below the `md` breakpoint (768px): the button that
 * opens the menu on the left (owner, 0.7.1: where the house icon was, as on
 * a desktop), the wordmark, and the account icon on the right.
 *
 * @param props.menuOpen - Whether the menu is open.
 * @param props.onMenuToggle - Opens or closes it.
 * @param props.menuButtonRef - Passed to the menu button, so the menu can
 *   give focus back to it.
 * @returns The mobile row, hidden from `md` up.
 */
export function MobileNavigation({
	menuOpen,
	onMenuToggle,
	menuButtonRef,
}: MobileNavigationProps) {
	return (
		<div className="flex w-full items-center justify-between md:hidden">
			{/* Both ends take a 24px box (the menu button, the account icon),
			    which keeps the wordmark centred: with justify-between, unequal
			    ends would shift it by half the difference. */}
			<HamburgerButton
				ref={menuButtonRef}
				isOpen={menuOpen}
				onClick={onMenuToggle}
			/>
			<AppTitle variant="mobile" />
			{/* the desktop row's icon colour */}
			<div className="flex text-muted-foreground">
				<UserAccountIcon />
			</div>
		</div>
	);
}
