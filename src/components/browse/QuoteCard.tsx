import { useTranslation } from 'react-i18next';
import { LuArrowRight } from 'react-icons/lu';
import { Link, type To } from 'react-router-dom';

import { buttonVariants } from '@/components/ui/buttonVariants';
import { TEXT_LINK } from '@/components/ui/textLink';
import { cn } from '@/lib/utils';
import type { Quote } from '@/types/quoteTypes';
import { IN_PAGE_NAVIGATION } from '@/utils/a11y/inPageNavigation';

interface QuoteCardProps {
	/** The quote. */
	quote: Quote;
	/** The address of its author's quotes (owner, 12.5i: 2a). */
	authorAddress: To;
	/** Each of its tags' address. */
	tagAddress: (tag: string) => To;
	/** The typing page's address for it. */
	to: To;
	/**
	 * Type This's name for screen readers, naming the quote by its opening
	 * words, so ten of them can be told apart; it holds the words on screen
	 * (WCAG 2.5.3).
	 */
	actionName: string;
}

/**
 * A quote in Browse's list (plan 12.5i; owner: 3a): the quote itself,
 * whole (quotes are short), its credit under it, as the typing page's
 * reads (the author, the work in a `<cite>`, the translator, the year),
 * its tags, and Type This. The author and each tag are links to the quotes
 * sharing them (2a), as the page's own change: the list changes under the
 * pointer, so they go to the section's heading (`#quotes`), which takes
 * focus and is scrolled into view.
 *
 * @param props - The quote, its filters' and its typing page's addresses,
 *   and Type This's name.
 * @returns The card.
 */
export function QuoteCard({
	quote,
	authorAddress,
	tagAddress,
	to,
	actionName,
}: QuoteCardProps) {
	const { t } = useTranslation();

	return (
		<article className="border-t border-border-subtle py-5">
			<blockquote className="text-lg text-foreground">
				<p>{quote.text}</p>
			</blockquote>
			<p className="mt-2 text-sm text-foreground-secondary">
				<Link
					to={authorAddress}
					state={IN_PAGE_NAVIGATION}
					className={TEXT_LINK}
				>
					{quote.author}
				</Link>
				{quote.workTitle && (
					<>
						, <cite>{quote.workTitle}</cite>
					</>
				)}
				{quote.translator && (
					<>
						, {t('TYPING.CREDIT_TRANSLATOR', { translator: quote.translator })}
					</>
				)}
				{quote.year !== undefined && <> ({quote.year})</>}
			</p>
			{quote.tags.length > 0 && (
				<ul
					aria-label={t('PAGES.BROWSE.QUOTE_TAGS')}
					className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-sm"
				>
					{quote.tags.map((tag) => (
						<li key={tag}>
							<Link
								to={tagAddress(tag)}
								state={IN_PAGE_NAVIGATION}
								className={TEXT_LINK}
							>
								{tag}
							</Link>
						</li>
					))}
				</ul>
			)}
			<Link
				to={to}
				aria-label={actionName}
				className={cn(
					buttonVariants({ variant: 'outline', size: 'sm' }),
					'mt-3'
				)}
			>
				{t('PAGES.BROWSE.TYPE_THIS')}
				<LuArrowRight aria-hidden="true" data-icon="inline-end" />
			</Link>
		</article>
	);
}
