import { useTranslation } from 'react-i18next';

import { useLanguage } from '@/hooks/useLanguage';
import { useRunClock } from '@/hooks/useRunClock';
import type { RunState } from '@/types/typingTypes';
import {
	clockText,
	liveWpm,
	progressPercent,
} from '@/utils/typing/liveFigures';

/** What shows while the WPM is held back (the first 2 seconds): a dash. */
const NO_FIGURE = '–';

interface LiveStatsProps {
	/** The run, as the session gives it. */
	run: RunState;
}

/**
 * The figures while typing (plan 9.3i): the time since the first key, the
 * net WPM so far (a dash in the first 2 seconds; owner, 9.3i: 1a) and how
 * far the caret has got, for screen readers: on screen the bar above the
 * row shows it (owner, 9.3i, after review: a bar instead of the
 * percentage). On the length line's row, under the text (3b). Before the
 * first key: `0:00` and a dash, so nothing moves when typing starts; once
 * finished, the final time and WPM.
 * Accuracy waits for its setting (`showLiveAccuracy`, off by default;
 * Phase 10).
 *
 * Each figure is named for screen readers (hidden labels), and nothing is
 * announced: a clock read out four times a second would drown the page.
 *
 * @param props - The run.
 * @returns The figures.
 */
export default function LiveStats({ run }: LiveStatsProps) {
	const { t } = useTranslation();
	const language = useLanguage();
	const elapsedMs = useRunClock(run);
	const wpm = liveWpm(run, elapsedMs);
	const progress = new Intl.NumberFormat(language, {
		style: 'percent',
	}).format(progressPercent(run) / 100);

	return (
		// tabular figures: each digit as wide, so the row doesn't jiggle; the
		// body text colour, a step above the quiet length beside it
		<dl className="flex gap-4 text-sm text-foreground-secondary tabular-nums">
			{/* <div>
				<dt className="sr-only">{t('TYPING.LIVE_TIME')}</dt>
				<dd>{clockText(elapsedMs)}</dd>
			</div> */}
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
