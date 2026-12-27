import type { ReactNode } from 'react';
import { LuArrowRight } from 'react-icons/lu';
import { Link, type To } from 'react-router-dom';

import { buttonVariants } from '@/components/ui/buttonVariants';
import { cn } from '@/lib/utils';

export interface ContentCardProps {
	/** The text's title, the card's heading. */
	title: string;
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
}

/**
 * One text in Browse's list (plan 11.3; owner, 11f: 5a one column, 3b a
 * Type This link on each): an `<article>` headed by its title (an `h3`,
 * under the section's `h2`), a line of details, the summary, and a link to
 * the typing page, drawn as the outline button. Phase 12's kinds use it
 * too (a quote's author, a passage's work).
 *
 * @param props - The card's title, details, summary and link.
 * @returns The card.
 */
export function ContentCard({
	title,
	details,
	summary,
	to,
	actionLabel,
	actionName,
}: ContentCardProps) {
	return (
		<article className="border-t border-border-subtle py-5">
			<h3 className="text-lg text-foreground">{title}</h3>
			<p className="mt-1 text-sm text-muted-foreground">{details}</p>
			{summary && <p className="mt-2 text-foreground-secondary">{summary}</p>}
			<Link
				to={to}
				aria-label={actionName}
				className={cn(
					buttonVariants({ variant: 'outline', size: 'sm' }),
					'mt-3'
				)}
			>
				{actionLabel}
				<LuArrowRight aria-hidden="true" data-icon="inline-end" />
			</Link>
		</article>
	);
}
