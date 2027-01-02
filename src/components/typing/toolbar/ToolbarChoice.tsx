import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { LuChevronDown } from 'react-icons/lu';

import { cn } from '@/lib/utils';
import { roomLeft } from '@/utils/layout/rowRoom';

/** One option: its value and the label drawn on its button. */
export interface ToolbarOption<Value extends string> {
	value: Value;
	label: string;
}

interface ToolbarChoiceProps<Value extends string> {
	/** The group's name, drawn before the options ("Paragraphs"). */
	label: string;
	options: readonly ToolbarOption<Value>[];
	/** The chosen option's value, or `null` when none of these is chosen. */
	value: Value | null;
	/** Told the value of the option pressed. */
	onChoose: (value: Value) => void;
	/** Extra classes for the whole group, merged last. */
	className?: string;
}

/**
 * One of a kind's choices in the typing toolbar (owner, 12.13: "horizontally
 * placed selection options grouped together"), **closed until pressed**
 * (owner, 12.13a: "just have Paragraph and when clicked it'll expand out ...
 * That would save space"): closed, one button, its name, the chosen option
 * and a chevron; pressed, it opens in place to every option side by side, the
 * chosen one pressed (`aria-pressed`) and focused, marked the way the style
 * marks a current item (underlined in Classic, bold in Modern). A pick, Esc,
 * a press outside it or focus leaving it closes it again. Buttons, not a
 * radio group: a radio's arrows choose as they move, and here a choice can
 * bring a new text. One box, its name inside it with the options (owner,
 * 12.13a: "should be in the same box"), drawn as the kind's dropdown and the
 * search are, and as tall (36 px), so the header keeps its height; all its
 * text in the dropdown's colour (owner, 12.13a: "This extra contrast change
 * is not needed"), the chosen option told by its chip and `current-item`.
 * **In a toolbar's row** (`data-toolbar-row`, `TextChoices`'), opened wider
 * than the room the row's other items leave, it takes the row until it
 * closes (owner, 12.13a, as the phone's search does): it marks itself
 * `data-takes-row`, and the row hides its other items. A letter typed on a
 * button still goes to the text (`useTypeToFocus`: a button keeps no
 * letters), which closes it, focus having left.
 *
 * @param props.label - The group's name, drawn before the options.
 * @param props.options - The options, in order.
 * @param props.value - The chosen option's value, or `null` for none.
 * @param props.onChoose - Told the value of the option pressed.
 * @param props.className - Extra classes for the whole group, merged last.
 * @returns The name and the buttons, as one named group.
 */
export default function ToolbarChoice<Value extends string>({
	label,
	options,
	value,
	onChoose,
	className,
}: ToolbarChoiceProps<Value>) {
	const labelId = useId();
	const optionsId = useId();
	const [open, setOpen] = useState(false);
	const [takesRow, setTakesRow] = useState(false);
	const boxRef = useRef<HTMLDivElement>(null);
	const toggleRef = useRef<HTMLButtonElement>(null);
	const optionsRef = useRef<HTMLSpanElement>(null);
	const chosen = options.find((option) => option.value === value);

	// opened in a toolbar's row, measured before the page is drawn: wider
	// than the room the row's other items leave, it takes the row; measured
	// with them shown (closed, it never takes it)
	useLayoutEffect(() => {
		const box = boxRef.current;
		const row = box?.closest<HTMLElement>('[data-toolbar-row]');
		if (!open || !box || !row) {
			setTakesRow(false);
			return;
		}
		setTakesRow(box.getBoundingClientRect().width > roomLeft(row, box));
	}, [open]);

	// opened: focus on the chosen option (the first with none), as the
	// kind's dropdown opens its list on the kind shown
	useEffect(() => {
		if (!open) return;
		const buttons = optionsRef.current?.querySelectorAll('button');
		const pressed = optionsRef.current?.querySelector<HTMLButtonElement>(
			'[aria-pressed="true"]'
		);
		(pressed ?? buttons?.[0])?.focus();
	}, [open]);

	// while open, a press outside it or focus arriving outside it closes it:
	// focusin covers Tab and a letter sent to the text; pointerdown a click
	// on something that takes no focus, and WebKit, whose clicked buttons
	// take none
	useEffect(() => {
		if (!open) return;
		const closeIfOutside = (event: Event) => {
			const box = boxRef.current;
			if (box && event.target instanceof Node && !box.contains(event.target)) {
				setOpen(false);
			}
		};
		document.addEventListener('pointerdown', closeIfOutside);
		document.addEventListener('focusin', closeIfOutside);
		return () => {
			document.removeEventListener('pointerdown', closeIfOutside);
			document.removeEventListener('focusin', closeIfOutside);
		};
	}, [open]);

	/**
	 * Closes it, focus back on its button if focus was inside it: the option
	 * focused is about to be hidden, which would leave focus nowhere.
	 */
	const close = () => {
		if (boxRef.current?.contains(document.activeElement)) {
			toggleRef.current?.focus();
		}
		setOpen(false);
	};

	/**
	 * Esc closes it while it's open.
	 *
	 * @param event - The key pressed inside the box.
	 */
	const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
		if (event.key === 'Escape' && open) close();
	};

	return (
		// one box, the name and the options inside it (owner, 12.13a: "the
		// label ... and the 1 2 3 4 selector should be in the same box"), drawn
		// as the kind's dropdown is (Select's trigger): bg-muted, rounded,
		// 36 px at least; a border in forced colours, where the fill vanishes.
		// Never wider than its line: where the line is narrower than it, open
		// (the line under the bar, French at 320 px), it wraps, taller, rather
		// than scroll the page sideways (12.13b)
		<div
			ref={boxRef}
			role="group"
			aria-labelledby={labelId}
			data-takes-row={open && takesRow ? '' : undefined}
			onKeyDown={onKeyDown}
			className={cn(
				'flex min-h-9 max-w-full shrink-0 flex-wrap items-center gap-0.5 rounded-lg bg-muted p-1 text-sm forced-colors:border',
				className
			)}
		>
			{/* the name, and closed the chosen option and a chevron. Named as
			    its text reads ("Paragraphs 1"), written out: from its two
			    spans the name came out "Paragraphs1" (jsdom; browsers differ
			    on the space). The name at the regular weight, so it reads as
			    the name. gap-1.5, the room the name's pr-1 and the box's
			    gap-0.5 leave open, so the chosen option stays in place as it
			    opens while it's the first. h-7: the box's 36 px less its
			    padding (with only a least height, h-full had none to take) */}
			<button
				ref={toggleRef}
				type="button"
				aria-label={!open && chosen ? `${label} ${chosen.label}` : label}
				aria-expanded={open}
				aria-controls={optionsId}
				onClick={() => (open ? close() : setOpen(true))}
				className={cn(
					'flex h-7 cursor-pointer items-center gap-1.5 rounded-md pl-2 whitespace-nowrap text-foreground',
					open ? 'pr-1' : 'pr-2'
				)}
			>
				<span id={labelId}>{label}</span>
				{!open && chosen && (
					<span className="current-item rounded-md bg-control-active px-2.5 py-1 font-medium whitespace-nowrap text-foreground shadow-sm">
						{chosen.label}
					</span>
				)}
				{!open && (
					<LuChevronDown
						aria-hidden="true"
						className="size-4 text-muted-foreground"
					/>
				)}
			</button>
			{/* the options, hidden while closed (none can hold focus then).
			    font-medium here, not on each button: the chosen one keeps it in
			    Classic (current-item sets the weight only in Modern) */}
			<span
				ref={optionsRef}
				id={optionsId}
				hidden={!open}
				className="flex flex-wrap items-center gap-0.5 font-medium"
			>
				{options.map((option) => {
					const isChosen = option.value === value;
					return (
						<button
							key={option.value}
							type="button"
							aria-pressed={isChosen}
							onClick={() => {
								onChoose(option.value);
								close();
							}}
							className={cn(
								// every option in the dropdown's colour, the chosen one's
								// too (owner, 12.13a: "we'll keep the text color the same")
								'rounded-md px-2.5 py-1 whitespace-nowrap text-foreground',
								// current-item: underlined or bold, so the choice shows by
								// more than its background
								isChosen
									? 'current-item bg-control-active shadow-sm'
									: 'cursor-pointer'
							)}
						>
							{option.label}
						</button>
					);
				})}
			</span>
		</div>
	);
}
