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
 * belongs above the text": an `h3`, upright in a `<cite>`, then its
 * translator and its year, a translation's: owner, after 12.5i-2, A:
 * "Meditations, translated by George Long (1862)"), the quote itself as
 * its body, whole (quotes are short), apart from the title, then one row
 * tight under it (a quote's block, as an article's title and its details
 * are one: owner, "clear blocks of title and text"), its tags on the left
 * and its author on the right (owner: "the author can be bottom right
 * while the tags are on the left"), then Type This at the card's start,
 * as an article's (owner: "we'll just keep on the left side for now as
 * the entire column is left sided"). The author and each tag are links to
 * the quotes sharing them (2a), as the page's own change: the list changes
 * under the pointer, so they go to the section's heading (`#quotes`),
 * which takes focus and is scrolled into view. The tags are drawn in the
 * body's grey (owner: "the same color as the cite element text"), **each
 * in a subtle box** (owner, after 12.5i-2: "a subtle block for each tag
 * word"): the muted fill, no line; the box is what says it's a control,
 * and in forced colours, where a fill vanishes, a border draws it. The
 * row is 12 px under the quote, more than a small line's 4 (owner: "space
 * the tag line a bit more"). **The author stands alone, amber, its
 * line only on hover** (owner, after 12.5i-2: amber and underlined, it
 * looked like the navigator's section shown), as the typing page's credit
 * link: with no text beside it, its colour can't be taken for the text's
 * (WCAG 1.4.1), so the translator and year moved into the title. A quote
 * with no work shows neither here; the typing page's credit does.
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
			{/* the card's title, as an article's: the work, its translator and
			    year after it (the year a translation's) */}
			{quote.workTitle && (
				<h3 className={CARD_CLASSES.title}>
					{/* upright, as an article's title (owner: "not italized") */}
					<cite className="not-italic">{quote.workTitle}</cite>
					{quote.translator &&
						`, ${t('TYPING.CREDIT_TRANSLATOR', { translator: quote.translator })}`}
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
			    under the tags where the row is too narrow for both. 12 px under
			    the quote, not a small line's 4: the boxes need the room */}
			<div className="mt-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2 text-sm text-foreground-secondary">
				{quote.tags.length > 0 && (
					<ul
						aria-label={t('PAGES.BROWSE.QUOTE_TAGS')}
						className="flex flex-wrap gap-2"
					>
						{quote.tags.map((tag) => (
							<li key={tag}>
								{/* a subtle box: the muted fill, the body's grey, darker
								    on hover; a border in forced colours, where the fill
								    vanishes */}
								<Link
									to={tagAddress(tag)}
									state={IN_PAGE_NAVIGATION}
									className="inline-block rounded-md bg-muted px-2 py-0.5 text-foreground-secondary transition-colors hover:text-foreground forced-colors:border"
								>
									{tag}
								</Link>
							</li>
						))}
					</ul>
				)}
				{/* alone, so its amber can't be taken for text beside it */}
				<p className="ml-auto text-right">
					<Link
						to={authorAddress}
						state={IN_PAGE_NAVIGATION}
						className={cn(TEXT_LINK, 'no-underline hover:underline')}
					>
						{quote.author}
					</Link>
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
