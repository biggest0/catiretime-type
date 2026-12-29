import type { Ref } from 'react';
import { useTranslation } from 'react-i18next';

import { cn } from '@/lib/utils';

/**
 * One of the three lines; they turn into an X while the menu is open.
 *
 * A line is a bar of background colour, and forced colours (Windows contrast
 * themes) replace every background with the page's: the icon would vanish.
 * `ButtonText` is one of the visitor's own colours, which that mode keeps.
 */
const LINE =
	'h-0.5 w-5 bg-foreground-secondary transition-all duration-300 forced-colors:bg-[ButtonText]';

interface HamburgerButtonProps {
	isOpen: boolean;
	onClick: () => void;
	ref?: Ref<HTMLButtonElement>;
}

/**
 * The three-line button that opens the menu (the pages, the account,
 * language, style and theme), at the left of the brand row. Two of them
 * are on the page, one per version of the row, the same at every width:
 * the lines alone, in a 24px box like the row's other icons (owner, 0.7.1:
 * "users know enough what the icon means"). "Menu" is its name, as its own
 * text hidden from the eye: the word a visitor says for it, with voice
 * control too.
 *
 * @param props.isOpen - Whether the menu is open (draws an X).
 * @param props.onClick - Opens or closes the menu.
 * @param props.ref - The button element, so the menu can give focus back to
 *   it when it closes (React 19 passes `ref` as an ordinary prop).
 * @returns The button.
 */
export function HamburgerButton({
	isOpen,
	onClick,
	ref,
}: HamburgerButtonProps) {
	const { t } = useTranslation();

	return (
		<button
			ref={ref}
			type="button"
			onClick={onClick}
			// what base-ui's own dialog trigger tells screen readers: it opens
			// a dialog, and whether that dialog is open
			aria-haspopup="dialog"
			aria-expanded={isOpen}
			className="flex h-6 w-6 cursor-pointer items-center justify-center"
		>
			<span
				aria-hidden="true"
				className="flex size-6 flex-col items-center justify-center"
			>
				<span className={cn(LINE, isOpen && 'translate-y-1.5 rotate-45')} />
				<span className={cn(LINE, 'mt-1', isOpen && 'opacity-0')} />
				<span
					className={cn(LINE, 'mt-1', isOpen && '-translate-y-1.5 -rotate-45')}
				/>
			</span>
			<span className="sr-only">{t('NAVIGATION.MENU')}</span>
		</button>
	);
}
