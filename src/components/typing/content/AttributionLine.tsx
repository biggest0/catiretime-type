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
 * The credit under a text (owner, plan 11d), with room above it, apart
 * from the text's own rows (owner, after 11g-3b; three times as much from
 * tablet width, 2026-12-27): "From Çatire Time", the
 * publisher's name a link to the text there, opening in a new tab so the
 * run isn't lost. A run over several articles (11g-2; owner, 11g: 5a)
 * names each, its title the link: "From Çatire Time: A · B". From tablet
 * width (`md`) it stays on one line, each title cut short with "…" where it
 * would wrap (the whole one in its `title`): the text is centred in the
 * screen there, so a second line would move it up as it arrives (11d: 1a).
 * On a phone the line wraps and every title shows whole (owner, 11g-2: b):
 * the text sits near the top there, so the line growing under it moves
 * nothing that was on screen.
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
			<p className="mt-6 text-sm text-muted-foreground md:mt-18">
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

	// several: each title is a link (a run's articles all come from one
	// publisher, the first's). A sentence that wraps on a phone; from md a
	// row on one line, which drops the spaces between its parts, so they're
	// inside them, kept (whitespace-pre): seen, and in the text a copy takes
	const { publisher } = credits[0].attribution;
	return (
		<p className="mt-6 text-sm text-muted-foreground md:mt-18 md:flex md:whitespace-nowrap">
			<span className="md:shrink-0 md:whitespace-pre">
				{t('TYPING.CREDIT_FROM_SEVERAL', { publisher })}{' '}
			</span>
			{credits.map(({ title, attribution }, index) => (
				<Fragment key={attribution.sourceUrl}>
					{index > 0 && (
						<span aria-hidden="true" className="md:shrink-0 md:whitespace-pre">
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
						className={cn(TEXT_LINK, 'md:flex md:min-w-0 md:items-baseline')}
					>
						<span className="md:truncate">{title}</span>
						<LuExternalLink
							aria-hidden="true"
							className={cn(NEW_TAB_ICON, 'md:shrink-0')}
						/>
					</a>
				</Fragment>
			))}
		</p>
	);
}
