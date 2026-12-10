import { cva } from 'class-variance-authority';

import { cn } from '@/lib/utils';

/** The recipe itself; `buttonVariants` (below) is the one to use. */
const buttonRecipe = cva(
	// every variant: layout, the label type (spaced capitals in Classic, as
	// written in Modern: label-size, button-tracking and label-case read the
	// style's variables), and the disabled, invalid and icon styles. No
	// focus classes: index.css draws the keyboard focus ring for everything
	// (shadcn's own was too faint to see). The dark: classes are shadcn's
	// opacity tweaks on tokens, the app's one allowed dark: exception. The
	// aria-disabled: look is the app's own (not upstream's): a button kept
	// focusable while it waits or sends is marked aria-disabled, not
	// disabled, and looks unavailable with no class of its own (owner BO).
	// Clicks still arrive: its handler ignores them. The look is a grey
	// fill with body text (a pair tokenContrast.test.ts checks), not half
	// opacity, which faded the text people read ("Resend in 30 Seconds") and the
	// focus ring with it, to 2.1:1 (BX). Forced colours (Windows contrast
	// themes) replace the grey with the visitor's button colours, so there
	// the text takes GrayText, the system's colour for "unavailable"
	"group/button inline-flex shrink-0 items-center justify-center rounded-lg border border-transparent bg-clip-padding label-size font-semibold button-tracking whitespace-nowrap label-case transition-all select-none active:not-aria-[haspopup]:translate-y-px disabled:pointer-events-none disabled:opacity-50 aria-disabled:cursor-not-allowed aria-disabled:bg-muted aria-disabled:text-foreground-secondary forced-colors:aria-disabled:text-[color:GrayText] aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-3.5",
	{
		variants: {
			variant: {
				// the amber fill: the main action. The hover is its own solid
				// token, which tokenContrast.test.ts checks the text on; a
				// translucent fill (upstream's bg-primary/80) lets the page show
				// through and lightened Classic's to 1.9:1 (K16)
				default: 'bg-primary text-primary-foreground hover:bg-primary-hover',
				// a border, no fill: secondary actions
				outline:
					'border-border bg-transparent hover:bg-muted hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground dark:hover:bg-input/30',
				// a grey fill
				secondary:
					'bg-secondary text-secondary-foreground hover:bg-[color-mix(in_oklch,var(--secondary),var(--foreground)_5%)] aria-expanded:bg-secondary aria-expanded:text-secondary-foreground',
				// no fill or border until hovered: icon buttons, menu triggers
				ghost:
					'hover:bg-muted hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground dark:hover:bg-muted/50',
				// a red tint: actions that delete or can't be undone
				destructive:
					'bg-destructive/10 text-destructive hover:bg-destructive/20 dark:bg-destructive/20 dark:hover:bg-destructive/30',
				// looks like a text link: the link colour (text-brand), not the
				// button fill (text-primary: Modern's is 2.15:1 on white)
				link: 'text-brand underline underline-offset-4 hover:underline',
			},
			// heights from 28 px (xs) to 44 px (lg); icon-* sizes are square
			size: {
				default:
					'h-10 gap-1.5 px-6 has-data-[icon=inline-end]:pr-4 has-data-[icon=inline-start]:pl-4',
				xs: "h-7 gap-1 px-3 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2 [&_svg:not([class*='size-'])]:size-3",
				sm: 'h-9 gap-1 px-4 has-data-[icon=inline-end]:pr-3 has-data-[icon=inline-start]:pl-3',
				lg: 'h-11 gap-1.5 px-8 has-data-[icon=inline-end]:pr-5 has-data-[icon=inline-start]:pl-5',
				icon: 'size-10',
				'icon-xs': "size-7 [&_svg:not([class*='size-'])]:size-3",
				'icon-sm': 'size-9',
				'icon-lg': 'size-11',
			},
		},
		defaultVariants: {
			variant: 'default',
			size: 'default',
		},
	}
);

/**
 * The button class recipe: give it a variant and a size, get back the
 * classes. `Button` uses it, and it can make a link look like a button
 * without rendering `Button`. Kept out of `Button.tsx` so that file exports
 * only the component, which Fast Refresh needs to hot-swap it.
 *
 * The classes come merged (`cn`), so it can be used alone. Some variants
 * replace a base class: the base's `border-transparent` and `outline`'s
 * `border-border` both set the border colour, and without the merge the
 * built CSS picks the base's, so an outline link had no border (measured).
 *
 * @param options - `variant` and `size` (both optional, see above) and
 *   `className`, extra classes added last, which win over the recipe's.
 * @returns The class string, e.g. `buttonVariants({ variant: 'outline' })`.
 */
export function buttonVariants(
	options?: Parameters<typeof buttonRecipe>[0]
): string {
	return cn(buttonRecipe(options));
}
