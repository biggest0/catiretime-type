import {
	lazy,
	Suspense,
	useCallback,
	useEffect,
	useLayoutEffect,
	type MouseEvent,
} from 'react';
import { useTranslation } from 'react-i18next';
import type { To } from 'react-router-dom';

import LiveStats from '@/components/typing/stats/LiveStats';
import ProgressBar from '@/components/typing/stats/ProgressBar';
import Countdown from '@/components/typing/stats/Countdown';
import TextLength from '@/components/typing/stats/TextLength';
import TimeProgressBar from '@/components/typing/stats/TimeProgressBar';
import HiddenInput from '@/components/typing/surface/HiddenInput';
import TypingSurface from '@/components/typing/surface/TypingSurface';
import TypingToolbar, {
	type NextAction,
} from '@/components/typing/toolbar/TypingToolbar';
import { useLanguage } from '@/hooks/useLanguage';
import { useTimeUp } from '@/hooks/useTimeUp';
import { useTypeToFocus } from '@/hooks/useTypeToFocus';
import { useTypingInput } from '@/hooks/useTypingInput';
import { type GrowRun, useTypingSession } from '@/hooks/useTypingSession';
import type { TypingDisplay } from '@/types/localStorageTypes';
import type { RunOptions, TextSegment } from '@/types/typingTypes';
import { progressFraction } from '@/utils/typing/liveFigures';
import { percentText, wholePercent } from '@/utils/typing/resultFigures';

/**
 * The results' file: its own, as only a finished run needs it (owner,
 * 9.3d: 1a). Started at the run's first key, so it's there by the finish.
 */
const loadResults = () => import('@/components/typing/stats/ResultsPanel');
const ResultsPanel = lazy(loadResults);

interface TypingPracticeProps {
	/** The text, kept stable by the caller: a new array starts a new run. */
	segments: readonly TextSegment[];
	/** How the run is typed; new settings start a new run. */
	options: RunOptions;
	/** How the text is drawn (plan 10d); a change never starts a new run. */
	display: TypingDisplay;
	/** What Next does, offered beside Restart once the run is finished (11e). */
	next?: NextAction;
	/** Where New Text goes: another text of the kind shown. */
	newText?: To;
	/** Told when New Text is pressed (the page then focuses it again). */
	onNewText?: () => void;
	/** Puts focus on New Text as it's shown: the text it asked for came. */
	focusNewText?: boolean;
	/**
	 * Told whether the run is finished, each time that changes (11h): the
	 * home page keeps a finished run's text through a language switch.
	 */
	onFinishedChange?: (finished: boolean) => void;
	/**
	 * Puts focus in the typing field as it's shown (11g-3b): after a search,
	 * focus goes to the text once it comes (owner, 11g: 3a).
	 */
	focusOnStart?: boolean;
	/**
	 * What the line under the text counts besides characters: words, or a
	 * drill's chunks (12.5f). Words by default.
	 */
	lengthUnit?: 'words' | 'chunks';
	/**
	 * How the text grows after each key, for a run that does (a timed
	 * test, 12.5g: `growTimedDrill`); taken when the text starts.
	 */
	grow?: GrowRun;
}

/**
 * One typing run (plan 9.3c, 9.3e, 9.3g–9.3k): the run
 * (`useTypingSession`), the keyboard (`useTypingInput`, through
 * `HiddenInput`), the text (`TypingSurface`), a bar that fills as it's
 * typed (`ProgressBar`), its length and the live figures under that
 * (`TextLength`, `LiveStats`: one row, 9.3i), and Restart
 * (`TypingToolbar`, 9.3h), with New Text beside it until the finish and
 * Next in its place after (owner, 0.7.1; Next: a link to the next text's
 * address, 11e, 11g). The row of choices is the page's (11d), drawn in the
 * header's bar (0.7.1), and so is the text's credit, in the text's line at
 * the top of the page (0.7.1). Once the run is finished, its results take
 * the text's place (`ResultsPanel`; owner, 9.3k: 1a) and the bar goes
 * (owner, 12.5j-5: the typing is done), Restart 40 px under them; the
 * field stays, so focus keeps its place and Esc still restarts. Esc or
 * Restart starts again; after Restart, focus goes back to the field so the
 * next key types.
 *
 * Screen readers hear the result once: a status line, always on the page
 * (a live region must exist before its text changes), says it at the
 * finish and is emptied by the next run.
 *
 * Nothing ever covers the text, and typing needs no click first (owner,
 * 9.3e): a letter typed anywhere but a text field, a menu or a dialog goes
 * to the field (`useTypeToFocus`). A press on the text is cancelled, then
 * the click puts focus in the field: a press on text takes focus away from
 * the field (measured in all three browsers).
 *
 * @param props - The text, the run's settings, the display settings, what
 *   Next does, where New Text goes, who to tell when
 *   New Text is pressed and when the run finishes, where focus goes as
 *   it's shown (the field, or New Text), what the line under the text
 *   counts (words, or a drill's chunks), and how a timed test's text grows.
 * @returns The run on screen.
 */
export default function TypingPractice({
	segments,
	options,
	display,
	next,
	newText,
	onNewText,
	focusNewText = false,
	onFinishedChange,
	focusOnStart = false,
	lengthUnit = 'words',
	grow,
}: TypingPracticeProps) {
	const { t } = useTranslation();
	const language = useLanguage();
	const { run, metrics, onEvent, restart } = useTypingSession(
		segments,
		options,
		grow
	);
	// a timed run (12.5g): the page's clock ends it at its mark
	useTimeUp(run, onEvent);
	const timed = options.timeLimitMs !== undefined;
	const inputProps = useTypingInput({ onEvent, onRestart: restart });
	const finished = run.status === 'finished';

	const fieldRef = inputProps.ref;
	const focusField = useCallback(() => fieldRef.current?.focus(), [fieldRef]);
	useTypeToFocus(focusField);

	// the page hears of the finish and of the next start before the screen
	// is drawn (a layout effect), so a text it held back takes the run's
	// place with no frame of the old one between (11h)
	useLayoutEffect(() => {
		onFinishedChange?.(finished);
	}, [finished, onFinishedChange]);

	// focus in the field when asked (after a search), so the next key types
	useEffect(() => {
		if (focusOnStart) focusField();
	}, [focusOnStart, focusField]);

	// the results' file starts loading at the first key
	useEffect(() => {
		if (run.status === 'running') void loadResults();
	}, [run.status]);

	/** Restart's click: a new run, then the keys go to it again. */
	const restartFromButton = () => {
		restart();
		focusField();
	};

	// New Text before and during the run, Next once it's finished, never
	// both (owner, 0.7.1). Next leaves focus to the new page (its heading);
	// the next key typed goes to the text (useTypeToFocus)
	const nextAction = finished ? next : undefined;
	const newTextAction = finished ? undefined : newText;

	// what screen readers hear at the finish, once
	let summary = '';
	if (finished) {
		summary = metrics
			? t('TYPING.FINISHED', {
					wpm: Math.round(metrics.netWpm),
					accuracy: percentText(wholePercent(metrics.accuracy), language),
				})
			: t('TYPING.TOO_SHORT');
	}

	return (
		<div>
			<div
				className="relative"
				onMouseDown={(event: MouseEvent) => event.preventDefault()}
				onClick={focusField}
			>
				{!finished && <TypingSurface run={run} display={display} />}
				<HiddenInput {...inputProps} />
			</div>
			{finished && (
				<Suspense fallback={null}>
					<ResultsPanel metrics={metrics} />
				</Suspense>
			)}
			{/* outside the text's area: their words can be selected; the
			    figures go under the length when the row is too narrow */}
			{/* a timed run's bar and line show its time, its text growing
			    (owner, 12.5g: 1a); no bar once finished (owner, 12.5j-5:
			    "we don't need to show the progress bar since typing is
			    finished") */}
			{!finished &&
				(timed ? (
					<TimeProgressBar run={run} />
				) : (
					<ProgressBar fraction={progressFraction(run)} />
				))}
			{!finished && (
				<div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
					{timed ? (
						<Countdown run={run} />
					) : (
						<TextLength prepared={run.prepared} unit={lengthUnit} />
					)}
					<LiveStats
						run={run}
						showWpm={display.showLiveWpm}
						showAccuracy={display.showLiveAccuracy}
					/>
				</div>
			)}
			<p role="status" className="sr-only">
				{summary}
			</p>
			<TypingToolbar
				onRestart={restartFromButton}
				next={nextAction}
				newText={newTextAction}
				onNewText={onNewText}
				focusNewText={focusNewText && !finished}
				finished={finished}
			/>
		</div>
	);
}
