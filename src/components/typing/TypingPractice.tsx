import { useCallback, useState, type MouseEvent } from 'react';

import FocusOverlay from '@/components/typing/surface/FocusOverlay';
import HiddenInput from '@/components/typing/surface/HiddenInput';
import TypingSurface from '@/components/typing/surface/TypingSurface';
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
 * One typing run (plan 9.3c): the run (`useTypingSession`), the keyboard
 * (`useTypingInput`, through `HiddenInput`), the text (`TypingSurface`) and,
 * while the field doesn't have focus, `FocusOverlay`. Esc starts again.
 *
 * A press on the text is cancelled, then a click puts focus in the field:
 * a press on text takes focus away from the field (measured in all three
 * browsers), so a click while typing would bring the overlay back.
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
	const [hasFocus, setHasFocus] = useState(false);

	const fieldRef = inputProps.ref;
	const focusField = useCallback(() => fieldRef.current?.focus(), [fieldRef]);

	return (
		<div
			className="relative"
			onMouseDown={(event: MouseEvent) => event.preventDefault()}
			onClick={focusField}
		>
			<TypingSurface run={run} />
			<HiddenInput
				{...inputProps}
				onFocus={() => setHasFocus(true)}
				onBlur={() => setHasFocus(false)}
			/>
			{!hasFocus && <FocusOverlay onFocusRequest={focusField} />}
		</div>
	);
}
