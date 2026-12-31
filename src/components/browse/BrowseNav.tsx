import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { cn } from '@/lib/utils';
import { IN_PAGE_NAVIGATION } from '@/utils/a11y/inPageNavigation';
import {
	type BrowseSectionName,
	browseQuery,
} from '@/utils/browse/browseQuery';

/** One of Browse's sections, as the navigator names it. */
export interface BrowseSection {
	/** Its name in the address (`?section=quotes`), and its heading's `id`. */
	id: BrowseSectionName;
	/** Its heading's words. */
	title: string;
}

interface BrowseNavProps {
	/** The sections with texts in them (owner, 11f: Aa), in the page's order. */
	sections: readonly BrowseSection[];
	/** The section shown. */
	current: BrowseSectionName;
}

/**
 * The row of links at the top of Browse that switches between its sections
 * (owner, 11f: "at the top there should be a navigator that takes users to
 * that section"; 12.5i: 1a, one shown at a time): News, Quotes, each other
 * kind as it's built. A navigation landmark of its own, named apart from
 * the menu's section links (only one `<nav>` may go unnamed).
 *
 * Each link goes to its section's address, from its first page and with
 * no filter (another section's category or page means nothing there), as
 * the page's own change (`IN_PAGE_NAVIGATION`): the link keeps focus and
 * the page stays where it is, as a category's link does. **The section
 * shown is underlined, and only it** (owner, after 12.5i-2: "just the one
 * that is currently displaying will have underline"), amber, in both
 * styles (`aria-current` for screen readers). Not `current-item`: Modern
 * marks a current item bold, with no underline.
 *
 * @param props.sections - The sections to switch between.
 * @param props.current - The section shown.
 * @returns The navigator.
 */
export function BrowseNav({ sections, current }: BrowseNavProps) {
	const { t } = useTranslation();

	return (
		<nav aria-label={t('PAGES.BROWSE.SECTIONS')} className="mt-6">
			<ul className="flex flex-wrap gap-x-6 gap-y-2">
				{sections.map(({ id, title }) => {
					const isCurrent = id === current;
					return (
						<li key={id}>
							<Link
								to={{ search: browseQuery({ section: id }) }}
								state={IN_PAGE_NAVIGATION}
								aria-current={isCurrent ? 'true' : undefined}
								className={cn(
									'text-foreground-secondary hover:text-foreground',
									isCurrent &&
										'text-brand underline underline-offset-4 hover:text-brand'
								)}
							>
								{title}
							</Link>
						</li>
					);
				})}
			</ul>
		</nav>
	);
}
