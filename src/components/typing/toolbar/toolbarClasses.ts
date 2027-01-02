/**
 * The look of the typing toolbar's choices (12.13c), one place for every
 * box: `ToolbarChoice`'s, and a drill's As written (`DrillLengthChoices`),
 * so they stay alike, as `CARD_CLASSES` keeps Browse's cards.
 */
export const TOOLBAR_CLASSES = {
	/**
	 * A choice's box (owner, 12.13a: the name and its options "in the same
	 * box"): drawn as the kind's dropdown is (Select's trigger), bg-muted,
	 * rounded, 36 px at least, a border in forced colours, where the fill
	 * vanishes. Never wider than its line: where the line is narrower than
	 * it, open (the line under the bar, French at 320 px), it wraps, taller,
	 * rather than scroll the page sideways (12.13b).
	 */
	box: 'flex min-h-9 max-w-full shrink-0 flex-wrap items-center gap-0.5 rounded-lg bg-muted p-1 text-sm forced-colors:border',
	/**
	 * An option, in the dropdown's colour, chosen or not (owner, 12.13a:
	 * "we'll keep the text color the same").
	 */
	option: 'rounded-md px-2.5 py-1 whitespace-nowrap text-foreground',
	/**
	 * The chosen option: its chip, and `current-item` (underlined in
	 * Classic, bold in Modern), so it shows by more than its background.
	 */
	chosen: 'current-item bg-control-active shadow-sm',
	/** An option not chosen: a pointer, nothing else. */
	notChosen: 'cursor-pointer',
} as const;
