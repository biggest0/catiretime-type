import { Fragment, type ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { LuExternalLink } from 'react-icons/lu';

import { TEXT_LINK } from '@/components/ui/textLink';
import { cn } from '@/lib/utils';
import type {
	PublisherCredit,
	TypingText,
	WorkCredit,
} from '@/types/typingTypes';

/**
 * What a text is credited with: its title, and an article's publisher or a
 * quote's or passage's author and work (12.5a).
 */
export type Credit = Pick<TypingText, 'title' | 'attribution'>;

/** An article's credit: who published it, and where. */
type ArticleCredit = Credit & { attribution: PublisherCredit };

interface AttributionLineProps {
	/**
	 * The run's texts, in order: one, or several (a run over articles); a
	 * quote's or a passage's alone.
	 */
	credits: readonly Credit[];
}

/**
 * Whether a credit is an article's.
 *
 * @param credit - A text's credit.
 * @returns `true` for a publisher's.
 */
const isArticleCredit = (credit: Credit): credit is ArticleCredit =>
	credit.attribution.type === 'publisher';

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
 * An article's credit (owner, plan 11d), in the text's line at the top of the
 * page, above the text (owner, 0.7.1: "the From Catire Time with the url
 * link should replace this", the kind's description): "From Çatire Time",
 * the publisher's name a link to the text there, opening in a new tab so
 * the run isn't lost. A run over several articles (11g-2; owner, 11g: 5a)
 * names each, its title the link: "From Çatire Time: A · B". It stays on
 * one line on every screen, each title cut short with "…" where it would
 * wrap (the whole one in its `title`; owner, 0.7.1, which ended 11g-2's
 * wrapping on phones): above the text, a second line would move it down as
 * it arrives and on each Next, and take a phone's room. Its links have no
 * underline until hovered (`CREDIT_LINK`). It has no margin: its place
 * (`TextChoices`' line) gives the room around it. Screen readers hear
 * where each link goes and that it opens a tab ("Read “Cat Wins Election”
 * on Çatire Time (opens in a new tab)"), a name that holds the words on
 * screen (WCAG 2.5.3). `noreferrer`: the site sends no referrer anywhere
 * (`index.html`, owner BD1).
 *
 * @param props.credits - The run's articles' credits, in order.
 * @returns The credit's line.
 */
function ArticleLine({ credits }: { credits: readonly ArticleCredit[] }) {
	const { t } = useTranslation();

	// one text: its publisher's name is the link
	if (credits.length === 1) {
		const [{ title, attribution }] = credits;
		return (
			<p className="text-sm text-muted-foreground">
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
		<p className="flex text-sm whitespace-nowrap text-muted-foreground">
			<span className="shrink-0 whitespace-pre">
				{t('TYPING.CREDIT_FROM_SEVERAL', { publisher })}{' '}
			</span>
			{credits.map(
				({ title, attribution }, index) =>
					attribution.type === 'publisher' && (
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
					)
			)}
		</p>
	);
}

/**
 * A part of a work's credit given up first when the line is too long: it
 * takes the room the other parts leave (from nothing, `basis-0`, growing,
 * `grow`), up to its whole length (`max-w-max`), so it alone is cut while
 * they fit; never below `2em` (a letter and "…"), so a part cut away
 * entirely leaves no `, ,` behind (seen in 12.5b's screenshots at 375 px).
 * Not a larger share of the shrinking (`shrink-[100]`, until 12.5c): the
 * other parts still shrank by a fraction of a pixel, which drew them with
 * "…" too ("Mara Q… ,", seen in 12.5c's screenshots, all three browsers).
 */
const CUT_FIRST = 'min-w-[2em] basis-0 grow max-w-max truncate';

/**
 * A part given up once the first is down to its letter: they shrink only
 * when they don't fit beside it.
 */
const CUT_THEN = 'min-w-[2em] truncate';

/** A part never cut: a comma between parts, the year. */
const KEPT = 'shrink-0 whitespace-pre';

/**
 * A quote's or a passage's credit (owner, 12.5a), in the same line as an
 * article's: the author first, as a citation (1a: `Mara Quill, “The
 * Kettle”, Small Hours, translated by Jules Arden (1908)`); a passage's
 * own title in quotation marks, the work's in italics, a `<cite>` (3a);
 * the translator named, then the year, the translation's (4a); a part it
 * hasn't, left out with its comma. **No link** (2c: nothing leads out of
 * the site), so the source isn't shown. One line, as an article's: where
 * it doesn't fit, the work's title gives way first (`CUT_FIRST`: it takes
 * the room the others leave), then the other parts, with "…"; the commas
 * and the year stay. A cut title's whole is its `title`, for a
 * pointer resting on it; screen readers hear the whole line.
 *
 * @param props.credit - The work's credit.
 * @returns The credit's line.
 */
function WorkLine({ credit }: { credit: WorkCredit }) {
	const { t } = useTranslation();
	const { author, passageTitle, workTitle, translator, year } = credit;

	// the parts in their order, each drawn as it's cut
	const parts: ReactElement[] = [
		<span key="author" className={CUT_THEN}>
			{author}
		</span>,
	];
	if (passageTitle !== undefined) {
		parts.push(
			<span key="passage" title={passageTitle} className={CUT_THEN}>
				{t('TYPING.CREDIT_PASSAGE_TITLE', { title: passageTitle })}
			</span>
		);
	}
	if (workTitle !== undefined) {
		parts.push(
			<cite key="work" title={workTitle} className={cn(CUT_FIRST, 'italic')}>
				{workTitle}
			</cite>
		);
	}
	if (translator !== undefined) {
		parts.push(
			<span key="translator" className={CUT_THEN}>
				{t('TYPING.CREDIT_TRANSLATOR', { translator })}
			</span>
		);
	}

	// a row on one line drops the spaces between its parts, so the commas
	// keep theirs inside them (whitespace-pre), as the articles' line does
	return (
		<p className="flex text-sm whitespace-nowrap text-muted-foreground">
			{parts.map((part, index) => (
				<Fragment key={part.key}>
					{index > 0 && <span className={KEPT}>, </span>}
					{part}
				</Fragment>
			))}
			{year !== undefined && <span className={KEPT}> ({year})</span>}
		</p>
	);
}

/**
 * A text's credit, in the text's line at the top of the page (owner, 11d,
 * 0.7.1): an article's (`ArticleLine`), or a quote's or a passage's
 * (`WorkLine`, 12.5a). It has no margin: its place (`TextChoices`' line)
 * gives the room around it.
 *
 * @param props.credits - The run's texts' credits, in order: articles', or
 *   one work's.
 * @returns The credit's line, or nothing with no credit.
 */
export function AttributionLine({ credits }: AttributionLineProps) {
	const [first] = credits;
	if (first === undefined) return null;
	if (first.attribution.type === 'work') {
		return <WorkLine credit={first.attribution} />;
	}
	return <ArticleLine credits={credits.filter(isArticleCredit)} />;
}
