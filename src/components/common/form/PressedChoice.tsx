import { useId } from 'react';

import { cn } from '@/lib/utils';

/** One option: its value, its label, and the label's language if it has one. */
export interface PressedOption<Value extends string> {
	value: Value;
	label: string;
	/** A label in another language than the page's (a language's own name). */
	lang?: string;
}

interface PressedChoiceProps<Value extends string> {
	/** The row's name, shown before the options ("Style"). */
	label: string;
	options: readonly PressedOption<Value>[];
	/** The chosen option's value. */
	value: Value;
	/** Told the value of the option chosen. */
	onChoose: (value: Value) => void;
	/** Extra classes for the whole row, merged last. */
	className?: string;
}

/**
 * One choice of a few as a row of buttons, the chosen one pressed
 * (`aria-pressed`) and marked the way the style marks a current item
 * (underlined in Classic, bold in Modern): the label on the left, the
 * buttons on a track at the row's right end, as the typing settings' rows
 * place their options (owner, 12.8: "aligned to the right like how the
 * type settings align their options so its consistent throughout the
 * site"), one named group. The style row's look (plan 3.1), and the
 * menu's language row's since 12.8 (owner: "lets just display language
 * options like style options does right now"), so the two stay the same.
 * Every option is always a Tab stop, and the one chosen keeps focus: no
 * list folds away under it.
 *
 * @param props.label - The row's name, shown before the options.
 * @param props.options - The options, in order.
 * @param props.value - The chosen option's value.
 * @param props.onChoose - Told the value of the option chosen.
 * @param props.className - Extra classes for the whole row, merged last.
 * @returns The label and the buttons, as one named group.
 */
export function PressedChoice<Value extends string>({
	label,
	options,
	value,
	onChoose,
	className,
}: PressedChoiceProps<Value>) {
	// several can be on screen at once (the menu and the account page): one
	// id each
	const labelId = useId();

	return (
		<div
			role="group"
			aria-labelledby={labelId}
			className={cn('flex items-center justify-between gap-4', className)}
		>
			<span id={labelId} className="min-w-0">
				{label}
			</span>
			{/* font-medium here, not on each button: the chosen one inherits it
			    in Classic (current-item sets the weight only in Modern). No
			    overflow clipping: the focus ring is drawn outside a button,
			    and p-1 leaves it room (12.8: a clipped box cut it to its
			    sides) */}
			<div className="flex shrink-0 items-center gap-1 rounded-lg bg-muted p-1 font-medium">
				{options.map((option) => {
					const selected = option.value === value;
					return (
						<button
							key={option.value}
							type="button"
							lang={option.lang}
							onClick={() => onChoose(option.value)}
							aria-pressed={selected}
							className={cn(
								'rounded-md px-3 py-1.5 text-sm transition-colors',
								// current-item: underlined or bold, so the choice shows
								// by more than its background (1.4:1 in dark Modern)
								selected
									? 'current-item bg-control-active text-foreground shadow-sm'
									: // not muted-foreground: on bg-muted it is under 4.5:1
										'cursor-pointer text-foreground-secondary hover:text-foreground'
							)}
						>
							{option.label}
						</button>
					);
				})}
			</div>
		</div>
	);
}
