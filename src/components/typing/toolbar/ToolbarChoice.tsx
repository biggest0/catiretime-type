import { useEffect, useId, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { LuChevronDown } from 'react-icons/lu';

import { cn } from '@/lib/utils';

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
 * search are, and as tall (36 px), so the header keeps its height. A letter
 * typed on a button still goes to the text (`useTypeToFocus`: a button keeps
 * no letters), which closes it, focus having left.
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
	const boxRef = useRef<HTMLDivElement>(null);
	const toggleRef = useRef<HTMLButtonElement>(null);
	const optionsRef = useRef<HTMLSpanElement>(null);
	const chosen = options.find((option) => option.value === value);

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
		// 36 px; a border in forced colours, where the fill vanishes
		<div
			ref={boxRef}
			role="group"
			aria-labelledby={labelId}
			onKeyDown={onKeyDown}
			className={cn(
				'flex h-9 shrink-0 items-center gap-0.5 rounded-lg bg-muted p-1 text-sm forced-colors:border',
				className
			)}
		>
			{/* the name, and closed the chosen option and a chevron. Named as
			    its text reads ("Paragraphs 1"), written out: from its two
			    spans the name came out "Paragraphs1" (jsdom; browsers differ
			    on the space). The options' own grey for the name, not the
			    captions' (under 4.5:1 on bg-muted), at the regular weight, so
			    it reads as the name. gap-1.5, the room the name's pr-1 and the
			    box's gap-0.5 leave open, so the chosen option stays in place
			    as it opens while it's the first */}
			<button
				ref={toggleRef}
				type="button"
				aria-label={!open && chosen ? `${label} ${chosen.label}` : label}
				aria-expanded={open}
				aria-controls={optionsId}
				onClick={() => (open ? close() : setOpen(true))}
				className={cn(
					'flex h-full cursor-pointer items-center gap-1.5 rounded-md pl-2 whitespace-nowrap text-foreground-secondary transition-colors hover:text-foreground',
					open ? 'pr-1' : 'pr-2'
				)}
			>
				<span id={labelId}>{label}</span>
				{!open && chosen && (
					<span className="current-item rounded-md bg-control-active px-2.5 py-1 font-medium text-foreground shadow-sm">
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
				className="flex items-center gap-0.5 font-medium"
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
								'rounded-md px-2.5 py-1 whitespace-nowrap transition-colors',
								// current-item: underlined or bold, so the choice shows by
								// more than its background
								isChosen
									? 'current-item bg-control-active text-foreground shadow-sm'
									: // not muted-foreground: on bg-muted it is under 4.5:1
										'cursor-pointer text-foreground-secondary hover:text-foreground'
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
