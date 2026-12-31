import { useTranslation } from 'react-i18next';
import { LuArrowRight } from 'react-icons/lu';
import { Link, type To } from 'react-router-dom';

import { CARD_CLASSES } from '@/components/typing/content/cardClasses';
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
 * A quote in Browse's list (plan 12.5i; owner: 3a; laid out after 12.5i-1),
 * with an article's card's look (`CARD_CLASSES`; owner: "it should be
 * consistent"): the work it's from as the card's title (owner: "the title
 * belongs above the text": an `h3`, upright in a `<cite>`, its year after
 * it), the quote itself as its body, whole (quotes are short), apart from
 * the title, then one row tight under it (a quote's block, as an article's
 * title and its details are one: owner, "clear blocks of title and
 * text"), its tags on the left and its author on the right (owner: "the author
 * can be bottom right while the tags are on the left"; the translator
 * after the author, and the year when there's no work), then Type This at
 * the card's start, as an article's (owner: "we'll just keep on the left
 * side for now as the entire column is left sided"). The author and each
 * tag are links to the quotes sharing them (2a), as the page's own change:
 * the list changes under the pointer, so they go to the section's heading
 * (`#quotes`), which takes focus and is scrolled into view. The tags are
 * drawn in the body's grey, quieter than the author's amber (owner: "the
 * same color as the cite element text", grey when it was asked), underlined
 * still: what says they're links.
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
		<article className={CARD_CLASSES.card}>
			{/* the card's title, as an article's: the work, its year after it */}
			{quote.workTitle && (
				<h3 className={CARD_CLASSES.title}>
					{/* upright, as an article's title (owner: "not italized") */}
					<cite className="not-italic">{quote.workTitle}</cite>
					{year}
				</h3>
			)}
			{/* the body, as an article's summary: the quote itself */}
			<blockquote
				className={cn(
					quote.workTitle && CARD_CLASSES.bodyGap,
					CARD_CLASSES.body
				)}
			>
				<p>{quote.text}</p>
			</blockquote>
			{/* one row: the tags on the left, the author on the right; the author
			    under the tags where the row is too narrow for both */}
			<div
				className={cn(
					CARD_CLASSES.small,
					'flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm text-foreground-secondary'
				)}
			>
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
			{/* at the card's start, as an article's */}
			<Link
				to={to}
				aria-label={actionName}
				className={cn(
					buttonVariants({ variant: 'outline', size: 'sm' }),
					CARD_CLASSES.action
				)}
			>
				{t('PAGES.BROWSE.TYPE_THIS')}
				<LuArrowRight aria-hidden="true" data-icon="inline-end" />
			</Link>
		</article>
	);
}
