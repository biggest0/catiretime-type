import { useId, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { LineChart } from '@/components/common/charts/LineChart';
import { useLanguage } from '@/hooks/useLanguage';
import type { RunMetrics } from '@/types/typingTypes';
import { clockText } from '@/utils/typing/liveFigures';
import { BREAK } from '@/utils/typing/prepareText';
import {
	percentText,
	topMissed,
	wholePercent,
} from '@/utils/typing/resultFigures';

/** What a missed space shows; screen readers hear its name instead. */
const SPACE_MARK = '\u2423';
/** What a missed line break shows (the surface's return mark). */
const BREAK_MARK = '\u21b5';

interface ResultsPanelProps {
	/** The finished run's figures; `null` when it lasted under a second. */
	metrics: RunMetrics | null;
}

interface FigureProps {
	/** What the figure is ("Speed"). */
	label: string;
	/** The figure itself, written out. */
	children: ReactNode;
}

/**
 * One of the two main figures: large, its label under it. The label comes
 * first in the page, so a screen reader says it first.
 *
 * @param props - The label and the figure.
 * @returns A term and its value, for the panel's `<dl>`.
 */
function MainFigure({ label, children }: FigureProps) {
	return (
		<div className="flex flex-col-reverse items-center md:items-start">
			<dt className="text-sm text-muted-foreground">{label}</dt>
			<dd className="font-heading text-3xl whitespace-nowrap text-foreground tabular-nums sm:text-4xl">
				{children}
			</dd>
		</div>
	);
}

/**
 * A detail: its label, then the figure, on one line.
 *
 * @param props - The label and the figure.
 * @returns A term and its value, for the panel's `<dl>`.
 */
function Detail({ label, children }: FigureProps) {
	return (
		<div className="flex flex-wrap justify-center gap-x-2 md:justify-start">
			<dt className="text-muted-foreground">{label}</dt>
			<dd className="text-foreground-secondary">{children}</dd>
		</div>
	);
}

interface DottedProps {
	/** The items, already written out. */
	items: ReactNode[];
}

/**
 * Items on one line with a dot between them, the dot not read out.
 *
 * @param props - The items.
 * @returns The line.
 */
function Dotted({ items }: DottedProps) {
	return items.map((item, i) => (
		<span key={i}>
			{i > 0 && <span aria-hidden="true"> · </span>}
			{item}
		</span>
	));
}

interface MissedCharProps {
	/** The expected character. */
	char: string;
}

/**
 * A missed character as the results show it: itself, or for a space or a
 * line break a mark, with its name for screen readers (a mark alone reads
 * as "open box").
 *
 * @param props - The character.
 * @returns The character.
 */
function MissedChar({ char }: MissedCharProps) {
	const { t } = useTranslation();
	if (char === BREAK || char === ' ' || char === '\u00a0') {
		return (
			<>
				<span aria-hidden="true">
					{char === BREAK ? BREAK_MARK : SPACE_MARK}
				</span>
				<span className="sr-only">
					{t(char === BREAK ? 'TYPING.KEY_ENTER' : 'TYPING.KEY_SPACE')}
				</span>
			</>
		);
	}
	return <span className="font-typing">{char}</span>;
}

/**
 * A finished run's results (plan 9.3k), in place of the text (owner, 9.3k:
 * 1a): the speed and the accuracy first, large; then the raw speed, the
 * consistency and the time (owner, 9.3j: the time shows here, not while
 * typing); the characters by how they ended; the characters that got the
 * most wrong keys and the slowest words (owner, 9.3k: 2a). The speed and
 * the raw speed second by second (`LineChart`, plan 9.3l; owner: 1a both
 * lines, 2a no hover), under the two main figures on a phone and in the
 * page's order (3a), beside all the figures from `md`, which are on the
 * left (owner, 12.5j-5), so the results fit the room the text had. A run
 * under a second has no figures: it says so.
 *
 * Its own file (`lazy` in `TypingPractice`, loaded at the run's first
 * key): only a finished run needs it. Screen readers hear a summary from
 * `TypingPractice`'s status line; this is a section they can read through.
 *
 * Percentages are whole and rounded down (`wholePercent`: 100 means no
 * mistake), the WPM rounded, numbers in the page's language.
 *
 * @param props - The run's figures.
 * @returns The results.
 */
export default function ResultsPanel({ metrics }: ResultsPanelProps) {
	const { t } = useTranslation();
	const language = useLanguage();
	const headingId = useId();

	if (metrics === null) {
		return (
			<section aria-labelledby={headingId} className="py-4">
				<h2 id={headingId} className="sr-only">
					{t('TYPING.RESULTS')}
				</h2>
				<p className="text-center text-foreground-secondary">
					{t('TYPING.TOO_SHORT')}
				</p>
			</section>
		);
	}

	const percent = (value: number) => percentText(wholePercent(value), language);
	const missed = topMissed(metrics.missedChars);
	const { chars } = metrics;

	return (
		// from md, the figures on the left and the chart on the right (owner,
		// 12.5j-5: "the WPM and accuracy can be moved next to the other
		// metrics, have them on the left side"), so the results fit the room
		// the text had: the figures in the middle three rows, the two 1fr
		// rows around them taking what the chart's height leaves, so they
		// stay centred beside it and keep their own gaps
		<section
			aria-labelledby={headingId}
			className="py-4 md:grid md:grid-cols-[2fr_3fr] md:grid-rows-[1fr_auto_auto_auto_1fr] md:gap-x-10 md:py-2"
		>
			<h2 id={headingId} className="sr-only">
				{t('TYPING.RESULTS')}
			</h2>
			<dl className="flex flex-wrap justify-center gap-x-10 gap-y-4 sm:gap-x-16 md:col-start-1 md:row-start-2 md:justify-start">
				<MainFigure label={t('TYPING.RESULT_SPEED')}>
					{t('TYPING.WPM', { value: Math.round(metrics.netWpm) })}
				</MainFigure>
				<MainFigure label={t('TYPING.RESULT_ACCURACY')}>
					{percent(metrics.accuracy)}
				</MainFigure>
			</dl>
			{/* under the speed it explains (owner, 9.3l: 3a), so screen
			    readers and phones have it there; from md beside the figures,
			    its plot shorter (12.5j-5); none for a one-second run (one
			    point makes no line) */}
			<LineChart
				className="mt-6 md:col-start-2 md:row-span-5 md:row-start-1 md:mt-0 md:self-center"
				plotClassName="md:h-32"
				label={t('TYPING.CHART_LABEL')}
				yUnit={t('TYPING.CHART_WPM')}
				xUnit={t('TYPING.CHART_SECONDS')}
				lines={[
					{
						label: t('TYPING.RESULT_SPEED'),
						values: metrics.wpmSeries.net,
						look: 'main',
					},
					{
						label: t('TYPING.RESULT_RAW'),
						values: metrics.wpmSeries.raw,
						look: 'second',
					},
				]}
			/>
			<dl className="mt-6 flex flex-wrap justify-center gap-x-6 gap-y-1 text-sm tabular-nums md:col-start-1 md:row-start-3 md:mt-3 md:justify-start">
				<Detail label={t('TYPING.RESULT_RAW')}>
					{t('TYPING.WPM', { value: Math.round(metrics.rawWpm) })}
				</Detail>
				<Detail label={t('TYPING.RESULT_CONSISTENCY')}>
					{percent(metrics.consistency)}
				</Detail>
				<Detail label={t('TYPING.RESULT_TIME')}>
					{clockText(metrics.durationMs)}
				</Detail>
			</dl>
			<dl className="mt-3 space-y-1 text-center text-sm md:col-start-1 md:row-start-4 md:text-left">
				<Detail label={t('TYPING.RESULT_CHARACTERS')}>
					<Dotted
						items={[
							t('TYPING.CHARS_CORRECT', { count: chars.correct }),
							t('TYPING.CHARS_CORRECTED', { count: chars.corrected }),
							t('TYPING.CHARS_INCORRECT', { count: chars.incorrect }),
						]}
					/>
				</Detail>
				{/* nothing missed: no line (a perfect run) */}
				{missed.length > 0 && (
					<Detail label={t('TYPING.RESULT_MISSED')}>
						<Dotted
							items={missed.map(({ char, count }) => (
								<>
									<MissedChar char={char} /> {count}
								</>
							))}
						/>
					</Detail>
				)}
				{metrics.slowestWords.length > 0 && (
					<Detail label={t('TYPING.RESULT_SLOWEST')}>
						{/* a word keeps its punctuation ("morning,"): dots between */}
						<Dotted items={metrics.slowestWords.map(({ text }) => text)} />
					</Detail>
				)}
			</dl>
		</section>
	);
}
