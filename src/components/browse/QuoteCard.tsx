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
 * A quote in Browse's list (plan 12.5i; owner: 3a; laid out after 12.5i-1):
 * the work it's from above it (owner: "the title belongs above the text":
 * in a `<cite>`, its year after it), the quote itself, whole (quotes are
 * short), then one row under it, its tags on the left and its author on
 * the right (owner: "the author can be bottom right while the tags are on
 * the left"; the translator after the author, and the year when there's
 * no work), then Type This. The author and each tag are links to the
 * quotes sharing them (2a), as the page's own change: the list changes
 * under the pointer, so they go to the section's heading (`#quotes`),
 * which takes focus and is scrolled into view. The tags are drawn in the
 * work's grey, quieter than the author's amber (owner: "the same color as
 * the cite element text"), underlined still: what says they're links.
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
	const year = quote.year !== undefined ? ` (${quote.year})` : '';

	return (
		<article className="border-t border-border-subtle py-5">
			{quote.workTitle && (
				<p className="mb-1 text-sm text-foreground-secondary">
					<cite>{quote.workTitle}</cite>
					{year}
				</p>
			)}
			<blockquote className="text-lg text-foreground">
				<p>{quote.text}</p>
			</blockquote>
			{/* one row: the tags on the left, the author on the right; the author
			    under the tags where the row is too narrow for both */}
			<div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm text-foreground-secondary">
				{quote.tags.length > 0 && (
					<ul
						aria-label={t('PAGES.BROWSE.QUOTE_TAGS')}
						className="flex flex-wrap gap-x-3 gap-y-1"
					>
						{quote.tags.map((tag) => (
							<li key={tag}>
								<Link
									to={tagAddress(tag)}
									state={IN_PAGE_NAVIGATION}
									className={cn(TEXT_LINK, 'text-foreground-secondary')}
								>
									{tag}
								</Link>
							</li>
						))}
					</ul>
				)}
				<p className="ml-auto text-right">
					<Link
						to={authorAddress}
						state={IN_PAGE_NAVIGATION}
						className={TEXT_LINK}
					>
						{quote.author}
					</Link>
					{quote.translator && (
						<>
							,{' '}
							{t('TYPING.CREDIT_TRANSLATOR', { translator: quote.translator })}
						</>
					)}
					{!quote.workTitle && year}
				</p>
			</div>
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
