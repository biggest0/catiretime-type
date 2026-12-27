import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import { LuExternalLink } from 'react-icons/lu';

import { TEXT_LINK } from '@/components/ui/textLink';
import { cn } from '@/lib/utils';
import type { TypingText } from '@/types/typingTypes';

/** What a text is credited with: its title and who published it, where. */
export type Credit = Pick<TypingText, 'title' | 'attribution'>;

interface AttributionLineProps {
	/** The run's texts, in order: one, or several (a run over articles). */
	credits: readonly Credit[];
}

/** The icon after a link that opens a new tab, for the eye. */
const NEW_TAB_ICON = 'ml-1 inline size-[1em] align-[-0.125em]';

/**
 * The credit under a text (owner, plan 11d): "From Çatire Time", the
 * publisher's name a link to the text there, opening in a new tab so the
 * run isn't lost. A run over several articles (11g-2; owner, 11g: 5a)
 * names each on one line, its title the link: "From Çatire Time: A · B".
 * The line never wraps (each title is cut short with "…" where it would,
 * the whole one in its `title`), so it's as tall as the room the loading
 * message leaves for it and nothing moves when the text arrives (11d: 1a).
 * Screen readers hear where each link goes and that it opens a tab
 * ("Read “Cat Wins Election” on Çatire Time (opens in a new tab)"), a name
 * that holds the words on screen (WCAG 2.5.3). `noreferrer`: the site
 * sends no referrer anywhere (`index.html`, owner BD1).
 *
 * @param props.credits - The run's texts' credits, in order.
 * @returns The credit's line.
 */
export function AttributionLine({ credits }: AttributionLineProps) {
	const { t } = useTranslation();

	// one text: its publisher's name is the link
	if (credits.length === 1) {
		const [{ title, attribution }] = credits;
		return (
			<p className="mt-2 text-sm text-muted-foreground">
				{t('TYPING.CREDIT_FROM')}{' '}
				<a
					href={attribution.sourceUrl}
					target="_blank"
					rel="noopener noreferrer"
					aria-label={t('TYPING.CREDIT_LINK', {
						title,
						publisher: attribution.publisher,
					})}
					className={TEXT_LINK}
				>
					{attribution.publisher}
					{/* a new tab, for the eye: the name says it to screen readers */}
					<LuExternalLink aria-hidden="true" className={NEW_TAB_ICON} />
				</a>
			</p>
		);
	}

	// several: each title is a link, on one line (a run's articles all
	// come from one publisher, the first's). A row drops the spaces between
	// its parts, so they're inside them, kept (whitespace-pre): seen, and
	// in the text a copy takes
	const { publisher } = credits[0].attribution;
	return (
		<p className="mt-2 flex text-sm whitespace-nowrap text-muted-foreground">
			<span className="shrink-0 whitespace-pre">
				{t('TYPING.CREDIT_FROM_SEVERAL', { publisher })}{' '}
			</span>
			{credits.map(({ title, attribution }, index) => (
				<Fragment key={attribution.sourceUrl}>
					{index > 0 && (
						<span aria-hidden="true" className="shrink-0 whitespace-pre">
							{' · '}
						</span>
					)}
					<a
						href={attribution.sourceUrl}
						target="_blank"
						rel="noopener noreferrer"
						aria-label={t('TYPING.CREDIT_LINK', {
							title,
							publisher: attribution.publisher,
						})}
						title={title}
						className={cn(TEXT_LINK, 'flex min-w-0 items-baseline')}
					>
						<span className="truncate">{title}</span>
						<LuExternalLink
							aria-hidden="true"
							className={cn(NEW_TAB_ICON, 'shrink-0')}
						/>
					</a>
				</Fragment>
			))}
		</p>
	);
}
