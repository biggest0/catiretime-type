import type { ReactNode } from 'react';
import { LuArrowRight } from 'react-icons/lu';
import { Link, type To } from 'react-router-dom';

import { CARD_CLASSES } from '@/components/typing/content/cardClasses';
import { buttonVariants } from '@/components/ui/buttonVariants';
import { cn } from '@/lib/utils';

/** A second link on a card, beside its first (plan 12.5i-2b). */
export interface CardAction {
	/** Where it goes. */
	to: To;
	/** Its words, e.g. "See More". */
	label: string;
	/** Its name for screen readers, naming the text, holding its words. */
	name: string;
	/** Its state, e.g. `IN_PAGE_NAVIGATION` for one that stays in the page. */
	state?: unknown;
}

export interface ContentCardProps {
	/** The text's title, the card's heading. */
	title: string;
	/**
	 * A short note on the title's line, right after it, outside the heading:
	 * a work's count of passages (12.5i-2b); none for most cards.
	 */
	titleAside?: ReactNode;
	/** A line under it: for an article, its category and date. */
	details: ReactNode;
	/** What it's about; left out when there's none. */
	summary?: string;
	/** The typing page's address for it. */
	to: To;
	/** The link's words, e.g. "Type This". */
	actionLabel: string;
	/**
	 * The link's name for screen readers, naming the text ("Type This: Cat
	 * Wins Election"), so ten of them can be told apart; it holds the words
	 * on screen (WCAG 2.5.3).
	 */
	actionName: string;
	/**
	 * The link's state, for one that stays in the page (a work's passages,
	 * 12.5i-2: `IN_PAGE_NAVIGATION`); none for the typing page.
	 */
	actionState?: unknown;
	/**
	 * A second link, beside the first: a work's other passages (See More,
	 * 12.5i-2b); none for a card of one link.
	 */
	secondAction?: CardAction;
}

/**
 * One text in Browse's list (plan 11.3; owner, 11f: 5a one column, 3b a
 * Type This link on each): an `<article>` headed by its title (an `h3`,
 * under the section's `h2`), a line of details, the summary, and a link to
 * the typing page, drawn as the outline button. Phase 12's kinds use it
 * too (a quote's author, a passage's work). A second link, when there is
 * one, sits beside the first in the same row, drawn the same way, without
 * the arrow (it doesn't go to the typing page): a work's See More
 * (12.5i-2b: 3a). The row wraps where both don't fit. A note can follow
 * the title on its line (`titleAside`, a work's count: owner, after
 * 12.5i-2b, "put it right after the title"), in the small line's look,
 * outside the heading, so the card is still named by its title alone.
 *
 * @param props - The card's title, details, summary and links.
 * @returns The card.
 */
export function ContentCard({
	title,
	titleAside,
	details,
	summary,
	to,
	actionLabel,
	actionName,
	actionState,
	secondAction,
}: ContentCardProps) {
	const button = buttonVariants({ variant: 'outline', size: 'sm' });

	return (
		<article className={CARD_CLASSES.card}>
			{/* the title's line: the title, then its note on the same baseline,
			    under it where a long title leaves no room */}
			<div className="flex flex-wrap items-baseline gap-x-3">
				<h3 className={CARD_CLASSES.title}>{title}</h3>
				{titleAside && (
					<span className="text-sm text-muted-foreground">{titleAside}</span>
				)}
			</div>
			<p className={cn(CARD_CLASSES.small, 'text-sm text-muted-foreground')}>
				{details}
			</p>
			{summary && (
				<p className={cn(CARD_CLASSES.bodyGap, CARD_CLASSES.body)}>{summary}</p>
			)}
			{/* the card's links, in one row that wraps where both don't fit */}
			<div className={cn(CARD_CLASSES.action, 'flex flex-wrap gap-3')}>
				<Link
					to={to}
					state={actionState}
					aria-label={actionName}
					className={button}
				>
					{actionLabel}
					<LuArrowRight aria-hidden="true" data-icon="inline-end" />
				</Link>
				{secondAction && (
					<Link
						to={secondAction.to}
						state={secondAction.state}
						aria-label={secondAction.name}
						className={button}
					>
						{secondAction.label}
					</Link>
				)}
			</div>
		</article>
	);
}
