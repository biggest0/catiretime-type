import { useTranslation } from 'react-i18next';

import { useLanguage } from '@/hooks/useLanguage';
import { useRunClock } from '@/hooks/useRunClock';
import type { RunState } from '@/types/typingTypes';
import { liveWpm, progressPercent } from '@/utils/typing/liveFigures';
import { percentText } from '@/utils/typing/resultFigures';

/** What shows while the WPM is held back (the first 2 seconds): a dash. */
const NO_FIGURE = '–';

interface LiveStatsProps {
	/** The run, as the session gives it. */
	run: RunState;
}

/**
 * The figures while typing (plan 9.3i, 9.3j): the net WPM so far (a dash in
 * the first 2 seconds; owner, 9.3i: 1a) and, for screen readers, how far
 * the caret has got: on screen the bar above the row shows it (owner, 9.3i,
 * after review). No time: the WPM is enough while typing, and the time
 * shows in the results (owner, 9.3j). On the length line's row, under the
 * text (3b). Before the first key, a dash, so nothing moves when typing
 * starts; once finished, the final WPM. Accuracy waits for its setting
 * (`showLiveAccuracy`, off by default; Phase 10).
 *
 * The time since the first key (`useRunClock`) is still read: the WPM is
 * worked out from it. Each figure is named for screen readers (hidden
 * labels), and nothing is announced: a figure read out four times a
 * second would drown the page.
 *
 * @param props - The run.
 * @returns The figures.
 */
export default function LiveStats({ run }: LiveStatsProps) {
	const { t } = useTranslation();
	const language = useLanguage();
	const elapsedMs = useRunClock(run);
	const wpm = liveWpm(run, elapsedMs);
	const progress = percentText(progressPercent(run), language);

	return (
		// tabular figures: each digit as wide, so the row doesn't jiggle; the
		// body text colour, a step above the quiet length beside it
		<dl className="flex gap-4 text-sm text-foreground-secondary tabular-nums">
			<div>
				<dt className="sr-only">{t('TYPING.LIVE_SPEED')}</dt>
				<dd>{t('TYPING.WPM', { value: wpm ?? NO_FIGURE })}</dd>
			</div>
			{/* the bar (ProgressBar) is its drawing, hidden from screen readers */}
			<div className="sr-only">
				<dt>{t('TYPING.LIVE_PROGRESS')}</dt>
				<dd>{progress}</dd>
			</div>
		</dl>
	);
}
