import { Link } from 'react-router-dom';

import CatBackground from '@/assets/app_title_background_cat.svg';
import { PAGE_ROUTES } from '@/constants/routes';
import { SITE_NAME } from '@/constants/site';
import { useLanguage } from '@/hooks/useLanguage';
import { localePath } from '@/i18n/languageAddress';
import { cn } from '@/lib/utils';

interface AppTitleProps {
	variant?: 'desktop' | 'mobile';
}

/**
 * The wordmark: `SITE_NAME` (a brand name, so never translated) shown in
 * capitals, its first letter over the cat drawing. A link home, as readers
 * expect a masthead to be, and the header's only one since 0.7.1, when
 * the menu button took the house icon's place (the menu's Type is the
 * other way home).
 *
 * @param props.variant - `desktop` (default) is centred on the whole header
 *   row and grows on wide screens; `mobile` is smaller and sits in the row.
 * @returns The wordmark link.
 */
export function AppTitle({ variant = 'desktop' }: AppTitleProps) {
	// the home page in the visitor's language (plan 4.6, CK)
	const language = useLanguage();

	return (
		// aria-label: the first letter's inline-block box makes Chrome read
		// the name as "Ç ATIRE TYPE", split in two. The label gives screen
		// readers the name in one piece, in normal case.
		<Link
			to={localePath(PAGE_ROUTES.HOME, language)}
			aria-label={SITE_NAME}
			className={cn(
				// uppercase: capitals from CSS, in every style (owner, plan 3.1:
				// not label-case, which Modern turns off); the page keeps the
				// name as written
				'font-semibold tracking-wide text-foreground uppercase',
				variant === 'desktop'
					? 'absolute left-1/2 -translate-x-1/2 text-3xl lg:text-5xl'
					: 'text-2xl'
			)}
		>
			<span className="relative inline-block">
				<span className="relative z-10">{SITE_NAME.charAt(0)}</span>
				{/* Decorative, so no alt text. An image can't take a colour
				    token, so dark mode inverts it (a documented dark: exception). */}
				<img
					src={CatBackground}
					alt=""
					className="absolute top-[52%] left-1/2 -z-10 h-5 w-5 -translate-x-1/2 -translate-y-1/2 md:top-[54%] md:h-6 md:w-6 lg:top-[57%] lg:h-9 lg:w-9 dark:opacity-80 dark:invert"
				/>
			</span>
			{SITE_NAME.slice(1)}
		</Link>
	);
}
