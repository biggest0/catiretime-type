import { Radio } from '@base-ui/react/radio';
import { RadioGroup } from '@base-ui/react/radio-group';
import { useId } from 'react';

/** One option of a choice. */
export interface ChoiceOption<Value extends string> {
	/** What's saved when it's chosen. */
	value: Value;
	/** Its name, on its segment (translated). */
	label: string;
	/** What it does, in a sentence (translated). */
	description: string;
}

interface SegmentedChoiceProps<Value extends string> {
	/** What's being chosen: the group's name (translated). */
	label: string;
	/** The options, in the order shown. */
	options: readonly ChoiceOption<Value>[];
	/** The option chosen now. */
	value: Value;
	/** Called with the option picked. */
	onChange: (value: Value) => void;
}

/**
 * One choice of several, as a row (plan 10b; owner: segments, the
 * explanation on the left, the options on the right): its name and the
 * chosen option's explanation on the left, the options as segments on the
 * right (from `sm`; on phones the segments go under the name).
 *
 * A radio group (owner, 10a: 3b, base-ui's `RadioGroup`): the W3C's
 * pattern for choosing one of several. Tab lands on the chosen option and
 * the arrow keys move and choose; screen readers hear "radio, checked".
 * Each option carries its own explanation (`aria-describedby`, from hidden
 * text), so a screen reader hears it on reaching the option; the shown one
 * is hidden from them, being the chosen option's again.
 *
 * Drawn like `StyleSelector`'s segments: the chosen one raised
 * (`bg-control-active`) and marked by more than that (`current-item`:
 * underlined in Classic, bold in Modern), and in forced colours, where the
 * background is replaced, in the system's highlight pair, the browser's own
 * changes turned off (`forced-color-adjust: none`): it puts a plate of the
 * page's colour behind text, and the highlight's text vanished on it (seen
 * in Chromium, plan 10b).
 *
 * The options are drawn two by two, and the row wraps only
 * between pairs (owner, 12.5d): where one line is too narrow (the four
 * lengths in French at 320 px, 11 px short in Classic and 33 in Modern,
 * measured), the second pair goes under the first; where it fits, it's
 * one line as before. Still one radio group: the arrows go on across.
 *
 * @param props - The name, the options, the chosen value and what to tell.
 * @returns The row.
 */
export function SegmentedChoice<Value extends string>({
	label,
	options,
	value,
	onChange,
}: SegmentedChoiceProps<Value>) {
	const id = useId();
	const labelId = `${id}-label`;
	const chosen = options.find((option) => option.value === value);
	// two by two: a pair never breaks, the row wraps between pairs
	const pairs = Array.from({ length: Math.ceil(options.length / 2) }, (_, n) =>
		options.slice(2 * n, 2 * n + 2)
	);

	return (
		<div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
			<div className="min-w-0">
				<span id={labelId} className="font-medium text-foreground">
					{label}
				</span>
				<p aria-hidden="true" className="mt-0.5 text-muted-foreground">
					{chosen?.description}
				</p>
			</div>
			{/* font-medium here, as in StyleSelector: the chosen one inherits
			    it in Classic (current-item sets the weight only in Modern) */}
			<RadioGroup
				aria-labelledby={labelId}
				value={value}
				onValueChange={(next) => onChange(next as Value)}
				className="flex shrink-0 flex-wrap items-center gap-1 self-start rounded-lg bg-muted p-1 font-medium sm:self-auto"
			>
				{pairs.map((pair) => (
					<span
						key={pair[0].value}
						className="flex items-center gap-1 whitespace-nowrap"
					>
						{pair.map((option) => (
							<Radio.Root
								key={option.value}
								value={option.value}
								aria-describedby={`${id}-${option.value}`}
								className="rounded-md px-3 py-1.5 text-sm whitespace-nowrap transition-colors data-checked:current-item data-checked:bg-control-active data-checked:text-foreground data-checked:shadow-sm data-unchecked:cursor-pointer data-unchecked:text-foreground-secondary data-unchecked:hover:text-foreground forced-colors:data-checked:bg-[Highlight] forced-colors:data-checked:text-[HighlightText] forced-colors:data-checked:forced-color-adjust-none"
							>
								{option.label}
							</Radio.Root>
						))}
					</span>
				))}
			</RadioGroup>
			{/* each option's explanation, for screen readers (hidden text can
			    still describe) */}
			<div hidden>
				{options.map((option) => (
					<span key={option.value} id={`${id}-${option.value}`}>
						{option.description}
					</span>
				))}
			</div>
		</div>
	);
}
