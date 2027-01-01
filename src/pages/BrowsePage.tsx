import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useSearchParams } from 'react-router-dom';

import { BrowseNav } from '@/components/browse/BrowseNav';
import { DrillsSection } from '@/components/browse/DrillsSection';
import { NewsSection } from '@/components/browse/NewsSection';
import { QuotesSection } from '@/components/browse/QuotesSection';
import { WorksSection } from '@/components/browse/WorksSection';
import { SectionHeader } from '@/components/common/layout/SectionHeader';
import { PageMeta } from '@/components/common/seo/PageMeta';
import { isInPageNavigation } from '@/utils/a11y/inPageNavigation';
import { readBrowseQuery } from '@/utils/browse/browseQuery';

/**
 * The catalogue (plan D21, 11f): every kind of text with texts in it, each
 * its own section, **one shown at a time** (owner, 12.5i: 1a), chosen in
 * the navigator at the top (owner, 11f: "at the top there should be a
 * navigator that takes users to that section"; `BrowseNav`, a switch since
 * 12.5i), its name in the address (`?section=quotes`; none, News, so the
 * links from before still work). Only the section shown asks for its list.
 * **News** (`NewsSection`, 11f), **Quotes** (`QuotesSection`, 12.5i),
 * **Prose** and **Poems** (`WorksSection`, 12.5i-2: their works, then a
 * work's passages), **Drills** (`DrillsSection`, 12.5i-3: the lessons). The
 * page's title, description and navigator sit above the header's own line,
 * the section shown below it (after 12.5i-2c).
 *
 * A section's filters and pages are in the address too (`readBrowseQuery`),
 * so a reload, Back and a shared link keep them. None of them moves focus
 * to the page's heading (`IN_PAGE_NAVIGATION`): the navigator's and a
 * category's links keep it, and a page of a list or a quote's filter puts
 * it on the section's heading (the address's `#place`), scrolled into view
 * below the sticky header.
 *
 * @returns The Browse page.
 */
export default function BrowsePage() {
	const { t } = useTranslation();
	const location = useLocation();
	const [params] = useSearchParams();
	const { section, category, author, tag, work, page } =
		readBrowseQuery(params);

	// a link within the page to a section's heading (a page of a list, a
	// quote's filter): it's scrolled into view (below the sticky header: its
	// scroll padding), then takes focus. Not focus() alone: WebKit doesn't
	// scroll to a heading it focuses (measured, 11f)
	useEffect(() => {
		if (!isInPageNavigation(location.state) || !location.hash) return;
		const heading = document.getElementById(location.hash.slice(1));
		heading?.scrollIntoView({ block: 'start' });
		heading?.focus({ preventScroll: true });
	}, [location.key, location.state, location.hash]);

	return (
		<section className="py-6">
			<PageMeta
				title={t('SEO.BROWSE.TITLE')}
				description={t('SEO.BROWSE.DESCRIPTION')}
			/>
			{/* the page's top: its title, description and navigator, set apart
			    from the section shown by the header's own line (owner, after
			    12.5i-2c: "a border like the one separating the header"), as wide
			    as the sections' column, the navigator close above it (owner: "a
			    closer tie that those 4 are what determines the section") */}
			<div className="max-w-3xl border-b-2 border-border-subtle pb-3">
				<SectionHeader title={t('SEO.BROWSE.TITLE')} as="h1" />
				<p className="max-w-2xl text-foreground-secondary">
					{t('SEO.BROWSE.DESCRIPTION')}
				</p>
				<BrowseNav
					sections={[
						{ id: 'news', title: t('PAGES.BROWSE.ARTICLE.TITLE') },
						{ id: 'quotes', title: t('TYPING.KIND_QUOTE') },
						{ id: 'prose', title: t('TYPING.KIND_PROSE') },
						{ id: 'poems', title: t('TYPING.KIND_POEM') },
						{ id: 'drills', title: t('TYPING.KIND_DRILL') },
					]}
					current={section}
				/>
			</div>
			{section === 'quotes' && (
				<QuotesSection author={author} tag={tag} page={page} />
			)}
			{section === 'prose' && (
				<WorksSection form="prose" work={work} page={page} />
			)}
			{section === 'poems' && (
				<WorksSection form="poem" work={work} page={page} />
			)}
			{section === 'drills' && <DrillsSection page={page} />}
			{section === 'news' && <NewsSection category={category} page={page} />}
		</section>
	);
}
