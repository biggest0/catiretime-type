import { useCallback, type MouseEvent } from 'react';

import TextLength from '@/components/typing/stats/TextLength';
import HiddenInput from '@/components/typing/surface/HiddenInput';
import TypingSurface from '@/components/typing/surface/TypingSurface';
import TypingToolbar from '@/components/typing/toolbar/TypingToolbar';
import { useTypeToFocus } from '@/hooks/useTypeToFocus';
import { useTypingInput } from '@/hooks/useTypingInput';
import { useTypingSession } from '@/hooks/useTypingSession';
import type { RunOptions, TextSegment } from '@/types/typingTypes';

interface TypingPracticeProps {
	/** The text, kept stable by the caller: a new array starts a new run. */
	segments: readonly TextSegment[];
	/** How the run is typed; new settings start a new run. */
	options: RunOptions;
}

/**
 * One typing run (plan 9.3c, 9.3e, 9.3g): the run (`useTypingSession`), the
 * keyboard (`useTypingInput`, through `HiddenInput`), the text
 * (`TypingSurface`), its length under it (`TextLength`) and the controls
 * (`TypingToolbar`, plan 9.3h). Esc or Restart starts again; after
 * Restart, focus goes back to the field so the next key types.
 *
 * Nothing ever covers the text, and typing needs no click first (owner,
 * 9.3e): a letter typed anywhere but a text field, a menu or a dialog goes
 * to the field (`useTypeToFocus`). A press on the text is cancelled, then
 * the click puts focus in the field: a press on text takes focus away from
 * the field (measured in all three browsers).
 *
 * @param props - The text and the run's settings.
 * @returns The run on screen.
 */
export default function TypingPractice({
	segments,
	options,
}: TypingPracticeProps) {
	const { run, onEvent, restart } = useTypingSession(segments, options);
	const inputProps = useTypingInput({ onEvent, onRestart: restart });

	const fieldRef = inputProps.ref;
	const focusField = useCallback(() => fieldRef.current?.focus(), [fieldRef]);
	useTypeToFocus(focusField);

	/** Restart's click: a new run, then the keys go to it again. */
	const restartFromButton = () => {
		restart();
		focusField();
	};

	return (
		<div>
			<div
				className="relative"
				onMouseDown={(event: MouseEvent) => event.preventDefault()}
				onClick={focusField}
			>
				<TypingSurface run={run} />
				<HiddenInput {...inputProps} />
			</div>
			{/* outside the text's area: its words can be selected */}
			<TextLength prepared={run.prepared} />
			<TypingToolbar onRestart={restartFromButton} />
		</div>
	);
}
