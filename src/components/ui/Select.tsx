import { Select as SelectPrimitive } from '@base-ui/react/select';
import { type ReactNode, useId } from 'react';
import { IoCheckmark } from 'react-icons/io5';
import { LuChevronDown } from 'react-icons/lu';

import { cn } from '@/lib/utils';

/*
 * An accessible select built on base-ui's Select: a button that opens a
 * list (the W3C's select-only combobox), with keyboard navigation,
 * typeahead, focus management and ARIA roles. From the shadcn registry
 * (base-sera), adapted like DropdownMenu: react-icons instead of the
 * registry's icon placeholder; the trigger drawn as the app's other choice
 * controls (`bg-muted`, 36 px, the radius scale) and the list as the menus'
 * panel; the shell's focus ring (upstream's `outline-none` and
 * `outline-hidden` removed; items draw it inside their row,
 * `-outline-offset-2`, as the panel would clip it); an item can carry a
 * description under its name, read as its description. Only the parts the
 * app uses: no group, label, separator or scroll arrows yet (a long list,
 * the drill lessons', 12.5e, scrolls in its panel, held to the room under
 * the trigger). First users: the typing page's kind (plan 0.7.1; owner:
 * "the app's own list") and a drill's lesson (12.5e).
 */

/**
 * The select's root: holds the value and the open state, and links the
 * trigger to the list. Renders no element of its own. Give it `items`
 * (each value with its label) so the trigger shows the chosen one's label
 * before the list has ever opened.
 *
 * @param props - base-ui's `Select.Root` props (`value`, `onValueChange`,
 *   `items`, …).
 * @returns The select's children, connected.
 */
function Select<Value>(props: SelectPrimitive.Root.Props<Value>) {
	return <SelectPrimitive.Root {...props} />;
}

/**
 * The button that shows the chosen option and opens the list, its chevron
 * after it. Name it (`aria-label`): it has no visible label of its own.
 *
 * @param props - base-ui's `Select.Trigger` props.
 * @param props.className - Extra classes, merged last.
 * @param props.children - What it shows: `SelectValue`.
 * @returns The trigger.
 */
function SelectTrigger({
	className,
	children,
	...props
}: SelectPrimitive.Trigger.Props) {
	return (
		<SelectPrimitive.Trigger
			data-slot="select-trigger"
			className={cn(
				'inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg bg-muted pr-3 pl-3 text-sm font-medium whitespace-nowrap text-foreground select-none forced-colors:border',
				className
			)}
			{...props}
		>
			{children}
			<SelectPrimitive.Icon className="flex text-muted-foreground">
				<LuChevronDown aria-hidden="true" className="size-4" />
			</SelectPrimitive.Icon>
		</SelectPrimitive.Trigger>
	);
}

/**
 * The chosen option's label, in the trigger (from the root's `items`).
 *
 * @param props - base-ui's `Select.Value` props.
 * @returns The label.
 */
function SelectValue(props: SelectPrimitive.Value.Props) {
	return <SelectPrimitive.Value data-slot="select-value" {...props} />;
}

/**
 * The list, opened under the trigger at its start (not over it: base-ui
 * lays the chosen item over the trigger by default, which hid the row),
 * at least as wide as the trigger, drawn like the menus' panel.
 *
 * @param props - base-ui's `Select.Popup` props.
 * @param props.className - Extra classes for the panel, merged last.
 * @param props.children - The options: `SelectItem`s.
 * @returns The list, in a portal at the end of `<body>`.
 */
function SelectContent({
	className,
	children,
	...props
}: SelectPrimitive.Popup.Props) {
	return (
		<SelectPrimitive.Portal>
			<SelectPrimitive.Positioner
				side="bottom"
				align="start"
				sideOffset={4}
				alignItemWithTrigger={false}
				className="isolate z-50 outline-none"
			>
				<SelectPrimitive.Popup
					data-slot="select-content"
					className={cn(
						'max-h-(--available-height) w-max max-w-[calc(100vw-2rem)] min-w-(--anchor-width) origin-(--transform-origin) overflow-x-hidden overflow-y-auto rounded-lg border border-border-subtle bg-popover py-1 text-popover-foreground shadow-lg duration-100 outline-none data-[side=bottom]:slide-in-from-top-2 data-[side=top]:slide-in-from-bottom-2 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:overflow-hidden data-closed:fade-out-0 data-closed:zoom-out-95',
						className
					)}
					{...props}
				>
					<SelectPrimitive.List>{children}</SelectPrimitive.List>
				</SelectPrimitive.Popup>
			</SelectPrimitive.Positioner>
		</SelectPrimitive.Portal>
	);
}

interface SelectItemProps extends SelectPrimitive.Item.Props {
	/** A line under the name saying what the option is; its description. */
	description?: ReactNode;
}

/**
 * One option: its name (what the trigger shows once chosen), a line under
 * it saying what it is when given, and a check mark while chosen. Named by
 * its name alone and described by that line, so a screen reader hears
 * "News", then what News is.
 *
 * @param props - base-ui's `Select.Item` props (`value`, …).
 * @param props.description - The line under the name.
 * @param props.className - Extra classes, merged last.
 * @param props.children - Its name.
 * @returns The option.
 */
function SelectItem({
	description,
	className,
	children,
	...props
}: SelectItemProps) {
	const id = useId();
	const nameId = `${id}-name`;
	const descriptionId = `${id}-description`;
	return (
		<SelectPrimitive.Item
			data-slot="select-item"
			aria-labelledby={nameId}
			aria-describedby={description ? descriptionId : undefined}
			className={cn(
				'relative flex cursor-pointer flex-col gap-0.5 py-2 pr-10 pl-4 text-sm text-foreground-secondary -outline-offset-2 select-none data-disabled:pointer-events-none data-disabled:opacity-50 data-highlighted:bg-muted data-highlighted:text-foreground',
				className
			)}
			{...props}
		>
			<SelectPrimitive.ItemText id={nameId} className="font-medium">
				{children}
			</SelectPrimitive.ItemText>
			{description && (
				<span id={descriptionId} className="text-muted-foreground">
					{description}
				</span>
			)}
			<SelectPrimitive.ItemIndicator className="pointer-events-none absolute top-2.5 right-4 flex">
				<IoCheckmark aria-hidden="true" className="size-4" />
			</SelectPrimitive.ItemIndicator>
		</SelectPrimitive.Item>
	);
}

export { Select, SelectContent, SelectItem, SelectTrigger, SelectValue };
