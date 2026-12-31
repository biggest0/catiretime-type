import ProgressBar from '@/components/typing/stats/ProgressBar';
import { useRunClock } from '@/hooks/useRunClock';
import type { RunState } from '@/types/typingTypes';
import { timeFraction } from '@/utils/typing/liveFigures';

interface TimeProgressBarProps {
	/** A timed run (plan 12.5g), as the session gives it. */
	run: RunState;
}

/**
 * The progress bar of a timed test (plan 12.5g): it fills with the time
 * used, not the text typed (a timed test's text grows, so the share typed
 * says nothing). Empty before the first key, full once the time is up;
 * drawn four times a second by the run's clock, this component alone.
 *
 * @param props.run - The timed run.
 * @returns The bar.
 */
export default function TimeProgressBar({ run }: TimeProgressBarProps) {
	const elapsedMs = useRunClock(run);
	return <ProgressBar fraction={timeFraction(run, elapsedMs) ?? 0} />;
}
