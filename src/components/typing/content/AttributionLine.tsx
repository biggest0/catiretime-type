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
	/** Its place's classes (a margin), merged last. */
	className?: string;
}

/** The icon after a link that opens a new tab, for the eye. */
const NEW_TAB_ICON = 'ml-1 inline size-[1em] align-[-0.125em]';

/**
 * A credit's link: the link colour, without the underline at rest (owner,
 * 0.7.1: "remove the underline of Catire Time", which drew the eye from
 * the text being typed), underlined on hover. Its cue besides colour is
 * the new-tab icon after it (WCAG 1.4.1: the amber is about 1.5:1 against
 * the grey line around it, too little alone); every other link inside text
 * keeps `TEXT_LINK`'s underline.
 */
const CREDIT_LINK = cn(TEXT_LINK, 'no-underline hover:underline');

/**
 * A text's credit (owner, plan 11d), in the line under the row above the
 * text (owner, 0.7.1: "the From Catire Time with the url link should
 * replace this", the kind's description): "From Çatire Time", the
 * publisher's name a link to the text there, opening in a new tab so the
 * run isn't lost. A run over several articles (11g-2; owner, 11g: 5a)
 * names each, its title the link: "From Çatire Time: A · B". It stays on
 * one line on every screen, each title cut short with "…" where it would
 * wrap (the whole one in its `title`; owner, 0.7.1, which ended 11g-2's
 * wrapping on phones): above the text, a second line would move it down as
 * it arrives and on each Next, and take a phone's room. Its links have no
 * underline until hovered (`CREDIT_LINK`). Its place gives its margin
 * (`className`). Screen readers hear where each link goes and that it opens a tab
 * ("Read “Cat Wins Election” on Çatire Time (opens in a new tab)"), a name
 * that holds the words on screen (WCAG 2.5.3). `noreferrer`: the site
 * sends no referrer anywhere (`index.html`, owner BD1).
 *
 * @param props.credits - The run's texts' credits, in order.
 * @param props.className - Its place's classes.
 * @returns The credit's line.
 */
export function AttributionLine({ credits, className }: AttributionLineProps) {
	const { t } = useTranslation();

	// one text: its publisher's name is the link
	if (credits.length === 1) {
		const [{ title, attribution }] = credits;
		return (
			<p className={cn('text-sm text-muted-foreground', className)}>
				{t('TYPING.CREDIT_FROM')}{' '}
				<a
					href={attribution.sourceUrl}
					target="_blank"
					rel="noopener noreferrer"
					aria-label={t('TYPING.CREDIT_LINK', {
						title,
						publisher: attribution.publisher,
					})}
					className={CREDIT_LINK}
				>
					{attribution.publisher}
					{/* a new tab, for the eye: the name says it to screen readers */}
					<LuExternalLink aria-hidden="true" className={NEW_TAB_ICON} />
				</a>
			</p>
		);
	}

	// several: each title is a link (a run's articles all come from one
	// publisher, the first's). A row on one line, which drops the spaces
	// between its parts, so they're inside them, kept (whitespace-pre):
	// seen, and in the text a copy takes
	const { publisher } = credits[0].attribution;
	return (
		<p
			className={cn(
				'flex text-sm whitespace-nowrap text-muted-foreground',
				className
			)}
		>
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
						className={cn(CREDIT_LINK, 'flex min-w-0 items-baseline')}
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
