import type { ReactNode } from 'react';
import { LuArrowRight } from 'react-icons/lu';
import { Link, type To } from 'react-router-dom';

import { CARD_CLASSES } from '@/components/typing/content/cardClasses';
import { buttonVariants } from '@/components/ui/buttonVariants';
import { cn } from '@/lib/utils';

export interface ContentCardProps {
	/** The text's title, the card's heading. */
	title: string;
	/**
	 * Where the title goes, when it's a link: a work's passages (12.5i-2c),
	 * with `IN_PAGE_NAVIGATION` as its state; none for most cards.
	 */
	titleLink?: { to: To; state?: unknown };
	/**
	 * A short note on the title's line, right after it, outside the heading:
	 * a work's count of passages (12.5i-2b); none for most cards.
	 */
	titleAside?: ReactNode;
	/**
	 * A line under it: for an article, its category and date; none for a
	 * card with nothing to say there (a drill lesson's, 12.5i-3).
	 */
	details?: ReactNode;
	/** What it's about; left out when there's none. */
	summary?: string;
	/**
	 * The body, when it's more than a line of text: a passage's excerpt that
	 * opens to its whole text (12.5i-2c, `PassageText`); in the summary's
	 * place, with its look and room.
	 */
	body?: ReactNode;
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
}

/**
 * One text in Browse's list (plan 11.3; owner, 11f: 5a one column, 3b a
 * Type This link on each): an `<article>` headed by its title (an `h3`,
 * under the section's `h2`), a line of details, the summary, and a link to
 * the typing page, drawn as the outline button. Phase 12's kinds use it
 * too (a quote's author, a passage's work). The title can be a link (a
 * work's to its passages: owner, 12.5i-2c, "when users hover over the
 * title, it should be clickable"; See More's job until then), the title's
 * look at rest, underlined on hover; a body can take the summary's place
 * (a passage that opens, 12.5i-2c). A note can follow
 * the title on its line (`titleAside`, a work's count: owner, after
 * 12.5i-2b, "put it right after the title"), in the small line's look,
 * outside the heading, so the card is still named by its title alone.
 *
 * @param props - The card's title, its note and link, details, summary or
 *   body, and Type This.
 * @returns The card.
 */
export function ContentCard({
	title,
	titleLink,
	titleAside,
	details,
	summary,
	body,
	to,
	actionLabel,
	actionName,
	actionState,
}: ContentCardProps) {
	return (
		<article className={CARD_CLASSES.card}>
			{/* the title's line: the title, then its note on the same baseline,
			    under it where a long title leaves no room */}
			<div className="flex flex-wrap items-baseline gap-x-3">
				<h3 className={CARD_CLASSES.title}>
					{titleLink ? (
						<Link
							to={titleLink.to}
							state={titleLink.state}
							className="underline-offset-4 hover:underline"
						>
							{title}
						</Link>
					) : (
						title
					)}
				</h3>
				{titleAside && (
					<span className="text-sm text-muted-foreground">{titleAside}</span>
				)}
			</div>
			{details && (
				<p className={cn(CARD_CLASSES.small, 'text-sm text-muted-foreground')}>
					{details}
				</p>
			)}
			{summary && (
				<p className={cn(CARD_CLASSES.bodyGap, CARD_CLASSES.body)}>{summary}</p>
			)}
			{body && (
				<div className={cn(CARD_CLASSES.bodyGap, CARD_CLASSES.body)}>
					{body}
				</div>
			)}
			<Link
				to={to}
				state={actionState}
				aria-label={actionName}
				className={cn(
					buttonVariants({ variant: 'outline', size: 'sm' }),
					CARD_CLASSES.action
				)}
			>
				{actionLabel}
				<LuArrowRight aria-hidden="true" data-icon="inline-end" />
			</Link>
		</article>
	);
}
