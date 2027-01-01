import { useTranslation } from 'react-i18next';
import { LuX } from 'react-icons/lu';

import { SocialMediaLinks } from '@/components/common/social/SocialMediaLinks';
import { StyleSelector } from '@/components/common/theme/StyleSelector';
import { ThemeToggle } from '@/components/common/theme/ThemeToggle';
import { UserAccountIcon } from '@/components/common/user/UserAccountIcon';
import { LanguageSwitcherMobile } from '@/components/layout/navBar/LanguageSwitcherMobile';
import { NavigationLinks } from '@/components/layout/navBar/NavigationLinks';
import { Sheet, SheetContent } from '@/components/ui/Sheet';
import { APP_VERSION } from '@/config/config';
import { useSwipeToClose } from '@/hooks/useSwipeToClose';
import { cn } from '@/lib/utils';
import { isFocusInPageContent } from '@/utils/a11y/pageFocus';

interface MobileMenuProps {
	isOpen: boolean;
	onClose: () => void;
	menuButton: () => HTMLButtonElement | null;
}

/**
 * The menu, on the `Sheet` primitive (base-ui Dialog): focus trap, Escape,
 * page scroll lock and focus return come with it. On top: a close button,
 * where the menu button was, and the theme toggle; then the section links
 * (the page's only place for them since 0.7.1), the account link, the
 * language row, the style, the social links, and the app version at the
 * bottom. A swipe to the left closes it too, the panel following the
 * finger. The whole screen on a phone; from `md` a panel at the left edge,
 * under its button, the page dimmed beside it (owner, 0.7.1: "the phone's
 * side menu" at every width; the name is from when it was the phones'
 * only; owner, Type 12.5j-1: "it should come from left side not right
 * side", the right edge until then).
 *
 * @param props.isOpen - Whether the menu is showing.
 * @param props.onClose - Closes it (the close button, Escape, a swipe).
 * @param props.menuButton - Gives the menu button shown now, which gets
 *   focus back when the menu closes (unless a link in it was followed:
 *   focus is then on the new page's heading, and stays there).
 * @returns The menu (nothing while closed).
 */
export function MobileMenu({ isOpen, onClose, menuButton }: MobileMenuProps) {
	const { t } = useTranslation();
	const { isDragging, dragOffset, touchHandlers } = useSwipeToClose(onClose);

	return (
		<Sheet open={isOpen} onOpenChange={(open) => !open && onClose()}>
			<SheetContent
				side="left"
				showCloseButton={false}
				// When the menu closes, focus goes back to its button. Not after
				// a navigation: RouteFocus has just put it on the new page's
				// heading, and base-ui would take it back for a named element.
				// `false` means "leave focus where it is".
				finalFocus={() => (isFocusInPageContent() ? false : menuButton())}
				// no visible title, so the label names the dialog
				aria-label={t('NAVIGATION.MENU_LABEL')}
				className={cn(
					// Each override repeats the Sheet's own `data-[side=left]:`
					// prefix: a plain class (border-r-0) loses to the prefixed one.
					// The whole screen below md, with no edge line; from md the
					// Sheet's own width (24rem) and line, the page dimmed beside it
					'bg-background text-foreground-secondary data-[side=left]:w-full data-[side=left]:border-r-0 data-[side=left]:sm:max-w-none data-[side=left]:md:max-w-sm data-[side=left]:md:border-r',
					// follow the finger without the slide animation's delay
					isDragging && 'transition-none'
				)}
				style={{
					transform: isDragging ? `translateX(${dragOffset}px)` : undefined,
				}}
				{...touchHandlers}
			>
				<div className="flex h-full flex-col justify-between overflow-y-auto p-4">
					<div>
						{/* Top bar: the close button left, where the menu button
						    was, so one spot opens and closes it (owner, Type
						    12.5j-1: 1a); the theme toggle right */}
						<div className="mb-6 flex items-center justify-between">
							<button
								type="button"
								onClick={onClose}
								aria-label={t('COMMON.CLOSE')}
								className="flex h-8 w-8 items-center justify-center rounded-full transition-colors hover:bg-muted"
							>
								<LuX className="h-5 w-5 text-muted-foreground" />
							</button>
							<ThemeToggle />
						</div>

						{/* the page's one unnamed navigation landmark (M1): the
						    header has none of its own since 0.7.1 */}
						<nav>
							<NavigationLinks />
						</nav>

						{/* Account, language and style */}
						<div className="mt-6 border-t border-border-subtle pt-4">
							<UserAccountIcon variant="full" />
							{/* the same row twice, the labels lined up with the account
							    link's text (px-4; 12.8) */}
							<LanguageSwitcherMobile className="mt-4 px-4" />
							<StyleSelector className="mt-4 px-4" />
						</div>

						<div className="mt-6 flex justify-center border-t border-border-subtle pt-4">
							<SocialMediaLinks />
						</div>
					</div>

					<div className="flex justify-end text-xs text-muted-foreground">
						{APP_VERSION}
					</div>
				</div>
			</SheetContent>
		</Sheet>
	);
}
