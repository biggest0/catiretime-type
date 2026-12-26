import { useId } from 'react';
import { LuChevronDown } from 'react-icons/lu';

import { cn } from '@/lib/utils';

/** One option of a dropdown. */
export interface SelectOption<Value extends string> {
	/** What's saved when it's chosen. */
	value: Value;
	/** Its name, in the list and on the dropdown once chosen. */
	label: string;
	/**
	 * Classes the dropdown takes while it's chosen: a font, so a font's
	 * name shows in that font (owner, 10g). None: the row's own.
	 */
	className?: string;
}

interface SelectChoiceProps<Value extends string> {
	/** What's being chosen: the dropdown's name (translated). */
	label: string;
	/** What the choice does, in a sentence (translated). */
	description: string;
	/** The options, in the order listed. */
	options: readonly SelectOption<Value>[];
	/** The option chosen now. */
	value: Value;
	/** Called with the option picked. */
	onChange: (value: Value) => void;
}

/**
 * One choice of many, as a row with a dropdown (plan 10g; owner: the fonts
 * are a dropdown, as more will join): laid out like `SegmentedChoice`, its
 * name and an explanation on the left, the dropdown on the right (from
 * `sm`; on phones under the name). Use it where the options wouldn't fit as
 * segments at 320 px.
 *
 * One explanation for the whole row, the same whatever is picked (owner,
 * 10g: an explanation that changed with the pick was confusing in a
 * dropdown). While an option is chosen the dropdown takes its classes, so
 * a font's name shows in that font; the open list is the browser's or the
 * phone's own, left as it draws it.
 *
 * The browser's own `<select>` (native elements stay native, BP §10.6): a
 * phone opens its own picker, the keys are the browser's (the arrows, a
 * letter to jump), and a screen reader hears its name, the chosen option
 * and the explanation (`aria-describedby`). Drawn like the segments'
 * track (`bg-muted`, the same height), the browser's arrow replaced by one
 * of the app's icons; in forced colours, where the background is replaced,
 * a border keeps its box.
 *
 * @param props - The name, the explanation, the options, the chosen value
 *   and what to tell.
 * @returns The row.
 */
export function SelectChoice<Value extends string>({
	label,
	description,
	options,
	value,
	onChange,
}: SelectChoiceProps<Value>) {
	const id = useId();
	const selectId = `${id}-select`;
	const descriptionId = `${id}-description`;
	const chosen = options.find((option) => option.value === value);

	return (
		<div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
			<div className="min-w-0">
				<label htmlFor={selectId} className="font-medium text-foreground">
					{label}
				</label>
				<p id={descriptionId} className="mt-0.5 text-muted-foreground">
					{description}
				</p>
			</div>
			<div className="relative shrink-0 self-start sm:self-auto">
				<select
					id={selectId}
					aria-describedby={descriptionId}
					value={value}
					// the option picked, found in the list: its value has the
					// options' own type, with no cast
					onChange={(event) => {
						const picked = options.find(
							(option) => option.value === event.target.value
						);
						if (picked) onChange(picked.value);
					}}
					className={cn(
						'cursor-pointer appearance-none rounded-lg bg-muted py-2.5 pr-9 pl-3 text-sm font-medium text-foreground forced-colors:border',
						chosen?.className
					)}
				>
					{options.map((option) => (
						<option key={option.value} value={option.value}>
							{option.label}
						</option>
					))}
				</select>
				<LuChevronDown
					aria-hidden="true"
					className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground"
				/>
			</div>
		</div>
	);
}
