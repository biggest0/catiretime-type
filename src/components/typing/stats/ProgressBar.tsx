interface ProgressBarProps {
	/** How far the run has got: 0 at the start, 1 once it's all typed. */
	fraction: number;
}

/**
 * A thin bar between the text and its figures that fills as the text is
 * typed, full once it's all typed (owner, 9.3i: instead of a percentage).
 * The text's width, so its end is the text's end.
 *
 * The fill is scaled (`scaleX`), not resized: a transform is drawn without
 * laying the page out again, at every key. It slides like the caret, except
 * under reduced motion. Forced colours drop background colours, so both
 * parts get a system colour there (the track a border, the fill
 * `CanvasText`).
 *
 * A drawing only: screen readers get the progress in words (`LiveStats`).
 * `data-progress` gives tests the fraction drawn.
 *
 * @param props - How far the run has got.
 * @returns The bar.
 */
export default function ProgressBar({ fraction }: ProgressBarProps) {
	return (
		<div
			aria-hidden="true"
			data-progress={fraction}
			className="mt-4 h-1 overflow-hidden rounded-full bg-typing-progress-track forced-colors:border"
		>
			<div
				className="h-full origin-left bg-typing-progress transition-transform duration-100 ease-out motion-reduce:transition-none forced-colors:bg-[CanvasText]"
				style={{ transform: `scaleX(${fraction})` }}
			/>
		</div>
	);
}
