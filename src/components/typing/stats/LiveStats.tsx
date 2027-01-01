import { useTranslation } from 'react-i18next';

import { useLanguage } from '@/hooks/useLanguage';
import { useRunClock } from '@/hooks/useRunClock';
import type { RunState } from '@/types/typingTypes';
import {
	liveAccuracy,
	liveWpm,
	progressPercent,
} from '@/utils/typing/liveFigures';
import { percentText, wholePercent } from '@/utils/typing/resultFigures';

/** What a figure shows before it has one: a dash. */
const NO_FIGURE = '–';

interface LiveSpeedProps {
	/** The run, as the session gives it. */
	run: RunState;
}

/**
 * The net WPM so far, a dash in the first 2 seconds (owner, 9.3i: 1a).
 * Its own component (plan 10e): the time since the first key
 * (`useRunClock`, which the WPM is worked out from) runs a frame loop four
 * times a second, and it runs only while the speed is shown.
 *
 * @param props - The run.
 * @returns The speed, named for screen readers.
 */
function LiveSpeed({ run }: LiveSpeedProps) {
	const { t } = useTranslation();
	const elapsedMs = useRunClock(run);
	const wpm = liveWpm(run, elapsedMs);

	return (
		<div>
			<dt className="sr-only">{t('TYPING.LIVE_SPEED')}</dt>
			<dd>{t('TYPING.WPM', { value: wpm ?? NO_FIGURE })}</dd>
		</div>
	);
}

interface LiveStatsProps {
	/** The run, as the session gives it. */
	run: RunState;
	/** Whether the speed shows (the `showLiveWpm` setting). */
	showWpm: boolean;
	/** Whether the accuracy shows (the `showLiveAccuracy` setting). */
	showAccuracy: boolean;
}

/**
 * The figures while typing (plan 9.3i, 9.3j, 10e), each shown or hidden by
 * its setting: the net WPM so far (`LiveSpeed`) and the accuracy so far
 * ("98% accuracy"; owner, 10e: b, so it isn't read as the progress), a dot
 * between them; and, for screen readers, how far the caret has got: on
 * screen the bar above the row shows it (owner, 9.3i, after review). No
 * time: the WPM is enough while typing, and the time shows in the results
 * (owner, 9.3j). On the length line's row, under the text (3b). Before the
 * first key, a dash for each figure, so nothing moves when typing starts;
 * once finished, the final figures. The accuracy is whole and rounded
 * down, as in the results, so 100% means no mistake yet.
 *
 * Each figure is named for screen readers (hidden labels), and nothing is
 * announced: a figure read out four times a second would drown the page.
 *
 * @param props - The run, and which figures to show.
 * @returns The figures.
 */
export default function LiveStats({
	run,
	showWpm,
	showAccuracy,
}: LiveStatsProps) {
	const { t } = useTranslation();
	const language = useLanguage();
	const progress = percentText(progressPercent(run), language);
	const accuracy = liveAccuracy(run);
	// a timed test's text grows (12.5g): its share typed says nothing, and
	// the countdown beside it gives the time left
	const timed = run.options.timeLimitMs !== undefined;

	return (
		// tabular figures: each digit as wide, so the row doesn't jiggle; the
		// body text colour, a step above the quiet length beside it
		<dl className="flex gap-2 text-sm text-foreground-secondary tabular-nums">
			{showWpm && <LiveSpeed run={run} />}
			{showAccuracy && (
				<div>
					<dt className="sr-only">{t('TYPING.LIVE_ACCURACY')}</dt>
					<dd>
						{/* the dot after the speed: inside the figure, as a <dl>
						    holds only its terms and figures */}
						{showWpm && (
							<span aria-hidden="true" className="mr-2">
								·
							</span>
						)}
						{t('TYPING.ACCURACY_VALUE', {
							value:
								accuracy === null
									? NO_FIGURE
									: percentText(wholePercent(accuracy), language),
						})}
					</dd>
				</div>
			)}
			{/* the bar (ProgressBar) is its drawing, hidden from screen readers */}
			{!timed && (
				<div className="sr-only">
					<dt>{t('TYPING.LIVE_PROGRESS')}</dt>
					<dd>{progress}</dd>
				</div>
			)}
		</dl>
	);
}
