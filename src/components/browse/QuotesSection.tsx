import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { QuoteCard } from '@/components/browse/QuoteCard';
import { SectionErrorMessage } from '@/components/common/feedback/SectionErrorMessage';
import { Pager } from '@/components/common/layout/Pager';
import { TEXT_LINK } from '@/components/ui/textLink';
import { PAGE_ROUTES } from '@/constants/routes';
import { useLanguage } from '@/hooks/useLanguage';
import { localePath } from '@/i18n/languageAddress';
import { mapQuoteToTypingText } from '@/mappers/typingTextMapper';
import { useGetQuotesPageQuery } from '@/store/api/quoteEndpoints';
import { IN_PAGE_NAVIGATION } from '@/utils/a11y/inPageNavigation';
import {
	BROWSE_PAGE_SIZE,
	browseQuery,
	pageCount,
} from '@/utils/browse/browseQuery';
import { quoteQuery } from '@/utils/typing/typingQuery';

/** The Quotes section's heading `id`: its name in the address, its `#place`. */
const QUOTES_ID = 'quotes';

interface QuotesSectionProps {
	/** The author whose quotes are shown, or `null` for every author's. */
	author: string | null;
	/** The tag whose quotes are shown, or `null` for every tag's. */
	tag: string | null;
	/** The page of the list, from 1. */
	page: number;
}

/**
 * Browse's Quotes section (plan 12.5i; owner: 1a, 2a, 3a): the quotes in
 * the page's language, 10 a page (News's), in the backend's order (by
 * author), each whole with its credit and tags and a Type This link to the
 * typing page (`QuoteCard`), then the pages. **Filtered by an author or a
 * tag** (2a), from a quote's credit or tags (the backend lists no authors
 * or tags of its own): a line then says which ("Quotes by Mara Quill"),
 * with "All quotes" back. The filter and the page are in the address, so a
 * reload, Back and a shared link keep them.
 *
 * Its states are News's: loading, failed (Try Again, focus on the
 * section's heading), none at all, and a page past the end with a link to
 * the first. A filter, "All quotes" and a page of the list go to the
 * section's heading (`#quotes`): `BrowsePage` scrolls it into view and
 * focuses it.
 *
 * @param props.author - The author shown, if any.
 * @param props.tag - The tag shown, if any.
 * @param props.page - The page of the list.
 * @returns The section.
 */
export function QuotesSection({ author, tag, page }: QuotesSectionProps) {
	const { t } = useTranslation();
	const language = useLanguage();
	const { currentData, isFetching, isError, refetch } = useGetQuotesPageQuery({
		page,
		limit: BROWSE_PAGE_SIZE,
		lang: language,
		author: author ?? undefined,
		tag: tag ?? undefined,
	});
	const heading = useRef<HTMLHeadingElement>(null);

	/** Try Again's click: ask again, focus on the section (the button goes). */
	const retry = () => {
		void refetch();
		heading.current?.focus();
	};

	/**
	 * The section's address for a filter and a page, its heading the place.
	 *
	 * @param filter - The author, the tag and the page.
	 * @returns The address.
	 */
	const addressOf = (filter: {
		author?: string | null;
		tag?: string | null;
		page?: number;
	}) => ({
		search: browseQuery({ section: 'quotes', ...filter }),
		hash: `#${QUOTES_ID}`,
	});

	const quotes = currentData?.quotes ?? [];
	const pages = pageCount(currentData?.count ?? 0, BROWSE_PAGE_SIZE);

	// what the status line says, in the list's place
	let status = null;
	if (!currentData && isFetching) {
		status = t('PAGES.BROWSE.QUOTES_LOADING');
	} else if (!currentData && isError) {
		status = (
			<SectionErrorMessage message={t('COMMON.LOAD_ERROR')} onRetry={retry} />
		);
	} else if (currentData && quotes.length === 0) {
		status =
			currentData.count === 0 ? (
				t('PAGES.BROWSE.QUOTES_EMPTY')
			) : (
				<>
					{t('PAGES.BROWSE.QUOTES_NO_SUCH_PAGE')}{' '}
					<Link
						to={addressOf({ author, tag })}
						state={IN_PAGE_NAVIGATION}
						className={TEXT_LINK}
					>
						{t('PAGES.BROWSE.FIRST_PAGE')}
					</Link>
				</>
			);
	}

	// which quotes are shown, when a filter is on
	let filtered = null;
	if (author) filtered = t('PAGES.BROWSE.QUOTES_BY', { author });
	else if (tag) filtered = t('PAGES.BROWSE.QUOTES_TAGGED', { tag });

	return (
		<section aria-labelledby={QUOTES_ID} className="mt-10 max-w-3xl">
			<h2
				id={QUOTES_ID}
				ref={heading}
				// focused from code (a filter, a page of the list, Try Again)
				tabIndex={-1}
				className="text-2xl text-foreground"
			>
				{t('TYPING.KIND_QUOTE')}
			</h2>
			<p className="mt-1 text-foreground-secondary">
				{t('TYPING.KIND_QUOTE_HINT')}
			</p>
			{filtered && (
				<p className="mt-4 text-sm text-foreground-secondary">
					{filtered}{' '}
					<Link
						to={addressOf({})}
						state={IN_PAGE_NAVIGATION}
						className={TEXT_LINK}
					>
						{t('PAGES.BROWSE.QUOTES_ALL')}
					</Link>
				</p>
			)}
			{/* always there, so screen readers hear it change */}
			<div role="status" className="mt-6 text-foreground-secondary">
				{status}
			</div>
			{quotes.length > 0 && (
				<ul className="mt-2">
					{quotes.map((quote) => (
						<li key={quote.id}>
							<QuoteCard
								quote={quote}
								authorAddress={addressOf({ author: quote.author })}
								tagAddress={(name) => addressOf({ tag: name })}
								to={{
									pathname: localePath(PAGE_ROUTES.HOME, language),
									search: quoteQuery(quote.id),
								}}
								actionName={t('PAGES.BROWSE.TYPE_THIS_NAMED', {
									title: mapQuoteToTypingText(quote).title,
								})}
							/>
						</li>
					))}
				</ul>
			)}
			{quotes.length > 0 && (
				<Pager
					page={page}
					pages={pages}
					pageAddress={(to) => addressOf({ author, tag, page: to })}
				/>
			)}
		</section>
	);
}
