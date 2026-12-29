import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router-dom';

import { TEXT_LINK } from '@/components/ui/textLink';
import { IN_PAGE_NAVIGATION } from '@/utils/a11y/inPageNavigation';

/** One of Browse's sections, as the navigator links to it. */
export interface BrowseSection {
	/** The section heading's `id`: the link's `#place`. */
	id: string;
	/** Its heading's words. */
	title: string;
}

interface BrowseNavProps {
	/** The sections with texts in them (owner, 11f: Aa), in the page's order. */
	sections: readonly BrowseSection[];
}

/**
 * The row of links at the top of Browse that takes visitors to a section
 * (owner, 11f): News now, each other kind as it's built (Phase 12). A
 * navigation landmark of its own, named apart from the menu's section links
 * (only one `<nav>` may go unnamed). Each link keeps the list's category and
 * page, and carries `IN_PAGE_NAVIGATION`: the page then puts focus on the
 * section's heading, which scrolls it into view (`RouteFocus` would have
 * put it on the page's own heading).
 *
 * @param props.sections - The sections to link to.
 * @returns The navigator.
 */
export function BrowseNav({ sections }: BrowseNavProps) {
	const { t } = useTranslation();
	const { search } = useLocation();

	return (
		<nav aria-label={t('PAGES.BROWSE.SECTIONS')} className="mt-6">
			<ul className="flex flex-wrap gap-x-6 gap-y-2">
				{sections.map(({ id, title }) => (
					<li key={id}>
						<Link
							to={{ search, hash: `#${id}` }}
							state={IN_PAGE_NAVIGATION}
							className={TEXT_LINK}
						>
							{title}
						</Link>
					</li>
				))}
			</ul>
		</nav>
	);
}
