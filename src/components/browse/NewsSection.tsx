import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { CategoryLinks } from '@/components/browse/CategoryLinks';
import { SectionErrorMessage } from '@/components/common/feedback/SectionErrorMessage';
import { Pager } from '@/components/common/layout/Pager';
import { ContentCard } from '@/components/typing/content/ContentCard';
import { TEXT_LINK } from '@/components/ui/textLink';
import {
	type ArticleCategory,
	CATEGORY_KEYS,
	isArticleCategory,
} from '@/constants/articleCategories';
import { PAGE_ROUTES } from '@/constants/routes';
import { PARENT_SITE } from '@/constants/site';
import { useLanguage } from '@/hooks/useLanguage';
import { localePath } from '@/i18n/languageAddress';
import { useGetArticlesPageQuery } from '@/store/api/articleEndpoints';
import type { ArticleInfo } from '@/types/articleTypes';
import { IN_PAGE_NAVIGATION } from '@/utils/a11y/inPageNavigation';
import {
	BROWSE_PAGE_SIZE,
	browseQuery,
	pageCount,
} from '@/utils/browse/browseQuery';
import { dateText } from '@/utils/format/dateText';
import { articleQuery } from '@/utils/typing/typingQuery';

/**
 * The News section's heading `id`: its name in the address, the pager's
 * `#place`.
 */
const NEWS_ID = 'news';

interface NewsSectionProps {
	/** The category shown, or `null` for all of them. */
	category: ArticleCategory | null;
	/** The page of the list, from 1. */
	page: number;
}

/**
 * Browse's News section (plan 11f; owner: "lets just call it News"), Çatire
 * Time's satirical articles, moved out of `BrowsePage` as it was when the
 * page got other sections (12.5i): its subsections are the categories
 * (`CategoryLinks`, Ba, Ca), then the articles, 10 a page (2a), each a card
 * with its category, date and summary and a Type This link to the typing
 * page (3b, one column: 5a), then the pages (`Pager`). The category and
 * the page are in the address (1a), so a reload, Back and a shared link
 * keep them.
 *
 * The list's request asks in the page's language; while it's on its way,
 * when it fails (Try Again), and when there's nothing to show, a status
 * line says so in its place. A page of the list puts focus on the
 * section's heading (the address's `#place`; `BrowsePage` scrolls it into
 * view, below the sticky header).
 *
 * @param props.category - The category shown.
 * @param props.page - The page of the list.
 * @returns The section.
 */
export function NewsSection({ category, page }: NewsSectionProps) {
	const { t } = useTranslation();
	const language = useLanguage();
	const { currentData, isFetching, isError, refetch } = useGetArticlesPageQuery(
		{
			page,
			limit: BROWSE_PAGE_SIZE,
			category: category ?? undefined,
			lang: language,
		}
	);
	const newsHeading = useRef<HTMLHeadingElement>(null);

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
	);
}
