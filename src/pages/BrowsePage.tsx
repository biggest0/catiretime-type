import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useSearchParams } from 'react-router-dom';

import { BrowseNav } from '@/components/browse/BrowseNav';
import { CategoryLinks } from '@/components/browse/CategoryLinks';
import { SectionErrorMessage } from '@/components/common/feedback/SectionErrorMessage';
import { Pager } from '@/components/common/layout/Pager';
import { SectionHeader } from '@/components/common/layout/SectionHeader';
import { PageMeta } from '@/components/common/seo/PageMeta';
import { ContentCard } from '@/components/typing/content/ContentCard';
import { TEXT_LINK } from '@/components/ui/textLink';
import {
	CATEGORY_KEYS,
	isArticleCategory,
} from '@/constants/articleCategories';
import { PAGE_ROUTES } from '@/constants/routes';
import { PARENT_SITE } from '@/constants/site';
import { useLanguage } from '@/hooks/useLanguage';
import { localePath } from '@/i18n/languageAddress';
import { useGetArticlesPageQuery } from '@/store/api/articleEndpoints';
import type { ArticleInfo } from '@/types/articleTypes';
import {
	IN_PAGE_NAVIGATION,
	isInPageNavigation,
} from '@/utils/a11y/inPageNavigation';
import {
	BROWSE_PAGE_SIZE,
	browseQuery,
	pageCount,
	readBrowseQuery,
} from '@/utils/browse/browseQuery';
import { dateText } from '@/utils/format/dateText';
import { articleQuery } from '@/utils/typing/typingQuery';

/** The News section's heading `id`: the navigator's and the pager's `#place`. */
const NEWS_ID = 'news';

/**
 * The catalogue (plan D21, 11f): every kind of text with texts in it, each
 * its own section, and a navigator at the top to each (owner, 11f: "at the
 * top there should be a navigator that takes users to that section", Aa:
 * only sections with texts, so News now, the other kinds as they're built
 * in Phase 12). **News**, Çatire Time's satirical articles (owner: "lets
 * just call it News"): its subsections are the categories (`CategoryLinks`,
 * Ba, Ca), then the articles, 10 a page (2a), each a card with its
 * category, date and summary and a Type This link to the typing page (3b,
 * one column: 5a), then the pages (`Pager`). The category and the page are
 * in the address (1a), so a reload, Back and a shared link keep them.
 *
 * The list's request asks in the page's language; while it's on its way,
 * when it fails (Try Again), and when there's nothing to show, a status
 * line says so in its place. A category or a page of the list doesn't
 * move focus to the page's heading (`IN_PAGE_NAVIGATION`): a category's
 * link keeps it, and a page of the list or the navigator's link puts it on
 * the section's heading (the address's `#place`), which scrolls it into
 * view, below the sticky header.
 *
 * @returns The Browse page.
 */
export default function BrowsePage() {
	const { t } = useTranslation();
	const language = useLanguage();
	const location = useLocation();
	const [params] = useSearchParams();
	const { category, page } = readBrowseQuery(params);
	const { currentData, isFetching, isError, refetch } = useGetArticlesPageQuery(
		{
			page,
			limit: BROWSE_PAGE_SIZE,
			category: category ?? undefined,
			lang: language,
		}
	);
	const newsHeading = useRef<HTMLHeadingElement>(null);

	// a link within the page to a section (the navigator, a page of the
	// list): that section's heading is scrolled into view (below the sticky
	// header: its scroll padding), then takes focus. Not focus() alone:
	// WebKit doesn't scroll to a heading it focuses (measured, 11f)
	useEffect(() => {
		if (!isInPageNavigation(location.state) || !location.hash) return;
		const heading = document.getElementById(location.hash.slice(1));
		heading?.scrollIntoView({ block: 'start' });
		heading?.focus({ preventScroll: true });
	}, [location.key, location.state, location.hash]);

	/** Try Again's click: ask again, focus on the section (the button goes). */
	const retry = () => {
		void refetch();
		newsHeading.current?.focus();
	};

	const articles = currentData?.articles ?? [];
	const pages = pageCount(currentData?.count ?? 0, BROWSE_PAGE_SIZE);

	// what the status line says, in the list's place
	let status = null;
	if (!currentData && isFetching) {
		status = t('PAGES.BROWSE.LOADING');
	} else if (!currentData && isError) {
		status = (
			<SectionErrorMessage message={t('COMMON.LOAD_ERROR')} onRetry={retry} />
		);
	} else if (currentData && articles.length === 0) {
		status =
			currentData.count === 0 ? (
				t('PAGES.BROWSE.EMPTY_CATEGORY')
			) : (
				<>
					{t('PAGES.BROWSE.NO_SUCH_PAGE')}{' '}
					<Link
						to={{ search: browseQuery({ category, page: 1 }) }}
						state={IN_PAGE_NAVIGATION}
						className={TEXT_LINK}
					>
						{t('PAGES.BROWSE.FIRST_PAGE')}
					</Link>
				</>
			);
	}

	/**
	 * An article's line of details: its category and date, as known.
	 *
	 * @param article - The article.
	 * @returns E.g. "Politics · Mar 27, 2026".
	 */
	const details = (article: ArticleInfo) => {
		const date = dateText(article.datePublishedIso, language);
		const name = isArticleCategory(article.mainCategory)
			? t(CATEGORY_KEYS[article.mainCategory])
			: null;
		return (
			<>
				{name}
				{name && date && <span aria-hidden="true"> · </span>}
				{date && <time dateTime={article.datePublishedIso}>{date}</time>}
			</>
		);
	};

	return (
		<section className="py-6">
			<PageMeta
				title={t('SEO.BROWSE.TITLE')}
				description={t('SEO.BROWSE.DESCRIPTION')}
			/>
			<SectionHeader title={t('SEO.BROWSE.TITLE')} as="h1" />
			<p className="max-w-2xl text-foreground-secondary">
				{t('SEO.BROWSE.DESCRIPTION')}
			</p>
			<BrowseNav
				sections={[{ id: NEWS_ID, title: t('PAGES.BROWSE.ARTICLE.TITLE') }]}
			/>
			<section aria-labelledby={NEWS_ID} className="mt-10 max-w-3xl">
				<h2
					id={NEWS_ID}
					ref={newsHeading}
					// focused from code (a page of the list, Try Again), never a Tab stop
					tabIndex={-1}
					className="text-2xl text-foreground"
				>
					{t('PAGES.BROWSE.ARTICLE.TITLE')}
				</h2>
				<p className="mt-1 text-foreground-secondary">
					{t('PAGES.BROWSE.ARTICLE.BODY', { parentSite: PARENT_SITE.name })}
				</p>
				<CategoryLinks current={category} />
				{/* always there, so screen readers hear it change */}
				<div role="status" className="mt-6 text-foreground-secondary">
					{status}
				</div>
				{articles.length > 0 && (
					<ul className="mt-2">
						{articles.map((article) => (
							<li key={article.id}>
								<ContentCard
									title={article.title}
									details={details(article)}
									summary={article.summary}
									to={{
										pathname: localePath(PAGE_ROUTES.HOME, language),
										search: articleQuery([article.id]),
									}}
									actionLabel={t('PAGES.BROWSE.TYPE_THIS')}
									actionName={t('PAGES.BROWSE.TYPE_THIS_NAMED', {
										title: article.title,
									})}
								/>
							</li>
						))}
					</ul>
				)}
				{articles.length > 0 && (
					<Pager
						page={page}
						pages={pages}
						pageAddress={(to) => ({
							search: browseQuery({ category, page: to }),
							hash: `#${NEWS_ID}`,
						})}
					/>
				)}
			</section>
		</section>
	);
}
