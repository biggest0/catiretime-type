import { useTranslation } from 'react-i18next';

import { useRunClock } from '@/hooks/useRunClock';
import type { RunState } from '@/types/typingTypes';
import { countdownText, timeLeftMs } from '@/utils/typing/liveFigures';

interface CountdownProps {
	/** A timed run (plan 12.5g), as the session gives it. */
	run: RunState;
}

/**
 * A timed test's time left (plan 12.5g; owner: 1a, under the text where its
 * length is for other texts, as a text that grows has none; 2a, the whole
 * time before the first key, then counting down from it as the run's clock
 * does). Rounded up to the second (`countdownText`): `0:30` at the start,
 * `0:00` only once the time is up. The clock's frame loop draws it four
 * times a second, this component alone.
 *
 * Named for screen readers ("Time left"), never announced as it counts: a
 * live region would speak every second over the typing. The finish is
 * announced, as every run's.
 *
 * @param props.run - The timed run.
 * @returns The countdown.
 */
export default function Countdown({ run }: CountdownProps) {
	const { t } = useTranslation();
	const elapsedMs = useRunClock(run);

	return (
		// tabular figures, as the live figures: the digits don't jiggle
		<p className="text-sm text-foreground-secondary tabular-nums">
			<span className="sr-only">{t('TYPING.TIME_LEFT')} </span>
			{countdownText(timeLeftMs(run, elapsedMs) ?? 0)}
		</p>
	);
}
