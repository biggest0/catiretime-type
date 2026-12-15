import { useTranslation } from 'react-i18next';
import { NavLink } from 'react-router-dom';

import { PAGE_ROUTES } from '@/constants/routes';
import { useLanguage } from '@/hooks/useLanguage';
import { useNavSections } from '@/hooks/useNavSections';
import { localePath } from '@/i18n/languageAddress';
import { cn } from '@/lib/utils';

/**
 * The row of section links under the brand, one per section the visitor
 * sees (`useNavSections()`: Stats only once signed in).
 * `NavLink` gives the current section `aria-current="page"` and the brand
 * colour, underlined. A section stays current on its own sub-pages (one at
 * `/a` is current at `/a/b`); Type, the home page, is current only at its
 * own address (`/`, `/fr/`).
 *
 * @returns The section navigation.
 */
export function SectionBar() {
	const { t } = useTranslation();
	// each section in the visitor's language (plan 4.6, CK)
	const language = useLanguage();
	const sections = useNavSections();

	return (
		<nav className="border-t-2 border-b-2 border-border-subtle transition-colors duration-200">
			{/* font-medium here, not on each link: the current one inherits it
			    in Classic (current-item sets the weight only in Modern) */}
			<div className="flex justify-center gap-6 font-medium">
				{sections.map(({ path, labelKey }) => (
					<NavLink
						key={path}
						to={localePath(path, language)}
						// the home page is current only at its own address, never
						// on the pages under it: React Router knows that for `/`
						// alone, `/fr/` has to say it
						end={path === PAGE_ROUTES.HOME}
						className={({ isActive }) =>
							cn(
								// label-case: capitals from CSS in the styles that want
								// them, real text in the page (see SectionHeader)
								'label-case cursor-pointer py-1 text-base whitespace-nowrap transition-colors md:text-lg',
								// current-item: underlined, or bold (the style's choice)
								isActive
									? 'text-brand current-item'
									: 'text-foreground-secondary hover:text-foreground'
							)
						}
					>
						{t(labelKey)}
					</NavLink>
				))}
			</div>
		</nav>
	);
}
