import { Dialog as DialogPrimitive } from '@base-ui/react/dialog';
import type { ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { LuX } from 'react-icons/lu';

import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';

/*
 * A modal dialog, built on base-ui's Dialog: it traps focus, closes on
 * Escape or a click outside, locks page scrolling, names itself from its
 * title (`aria-labelledby`) and returns focus to what opened it. Ported from
 * Çatire Time's (plan 10a), itself from the shadcn registry, adapted like
 * `Sheet.tsx`: react-icons instead of lucide and a translated close label.
 *
 * Below `md` it's a panel that slides up from the bottom (full width); from
 * `md` it's a card in the middle (owner, 10a: 2a). It sits in base-ui's
 * Viewport, a scrolling layer, rather than being placed with transforms, so
 * a dialog taller than the screen scrolls instead of running off it. It's
 * pushed down (or to the middle) by auto margins, not by aligning the
 * layer's items to its end: an item aligned to the end that's taller than
 * the layer runs off its top, where scrolling can't reach (Çatire's did:
 * the title and ✕ above a phone's screen, measured, plan 10b; K91). An
 * auto margin is 0 when there's no room, so a tall panel starts at the top.
 */

/**
 * The dialog's root: holds the open state. Renders no element of its own.
 *
 * @param props - base-ui's `Dialog.Root` props (`open`, `onOpenChange`, …).
 * @returns The dialog's children, connected.
 */
function Dialog({ ...props }: DialogPrimitive.Root.Props) {
	return <DialogPrimitive.Root data-slot="dialog" {...props} />;
}

/**
 * The button that opens the dialog.
 *
 * @param props - base-ui's `Dialog.Trigger` props (`render` to draw it as
 *   the app's `Button`).
 * @returns A `<button>` that opens the dialog.
 */
function DialogTrigger({ ...props }: DialogPrimitive.Trigger.Props) {
	return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />;
}

/**
 * A button that closes the dialog, for use inside it.
 *
 * @param props - base-ui's `Dialog.Close` props.
 * @returns A `<button>` that closes the dialog.
 */
function DialogClose({ ...props }: DialogPrimitive.Close.Props) {
	return <DialogPrimitive.Close data-slot="dialog-close" {...props} />;
}

/**
 * Renders its children at the end of `<body>`, above the page.
 *
 * @param props - base-ui's `Dialog.Portal` props.
 * @returns The portal.
 */
function DialogPortal({ ...props }: DialogPrimitive.Portal.Props) {
	return <DialogPrimitive.Portal data-slot="dialog-portal" {...props} />;
}

/**
 * The dimmed, blurred layer behind the dialog. Clicking it closes the
 * dialog.
 *
 * @param props.className - Extra classes, merged last.
 * @returns The overlay.
 */
function DialogOverlay({
	className,
	...props
}: DialogPrimitive.Backdrop.Props) {
	return (
		<DialogPrimitive.Backdrop
			data-slot="dialog-overlay"
			className={cn(
				'fixed inset-0 z-50 bg-black/20 transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0 supports-backdrop-filter:backdrop-blur-sm motion-reduce:transition-none',
				className
			)}
			{...props}
		/>
	);
}

/**
 * The dialog's panel, with its overlay, the scrolling layer around it and
 * (by default) a close button in the top-right corner.
 *
 * @param props.showCloseButton - Whether to show the close button (default
 *   true). Leave it on unless the dialog has its own way to close.
 * @param props.viewportClassName - Classes for the scrolling layer around
 *   the panel (to place it differently); the panel takes `className`.
 * @param props.children - The panel's content. Include a `DialogTitle`,
 *   which names the dialog for screen readers.
 * @param props.className - Extra classes for the panel, merged last.
 * @returns The dialog, in a portal.
 */
function DialogContent({
	className,
	viewportClassName,
	children,
	showCloseButton = true,
	...props
}: DialogPrimitive.Popup.Props & {
	showCloseButton?: boolean;
	viewportClassName?: string;
}) {
	const { t } = useTranslation();
	return (
		<DialogPortal>
			<DialogOverlay />
			<DialogPrimitive.Viewport
				data-slot="dialog-viewport"
				className={cn(
					'fixed inset-0 z-50 flex flex-col overflow-y-auto overscroll-contain md:p-6',
					viewportClassName
				)}
			>
				<DialogPrimitive.Popup
					data-slot="dialog-content"
					className={cn(
						// a panel along the bottom on phones (full width, top corners
						// rounded, sliding up: mt-auto); a card in the middle from md
						// (capped width, every corner rounded, fading and growing in:
						// m-auto). The data attributes that start and end the motion
						// are base-ui's
						'relative mt-auto flex w-full flex-col rounded-t-xl border-t border-border-subtle bg-popover bg-clip-padding text-sm text-popover-foreground shadow-lg transition-all duration-200 ease-out',
						'data-ending-style:translate-y-6 data-ending-style:opacity-0 data-starting-style:translate-y-6 data-starting-style:opacity-0',
						'md:m-auto md:max-w-lg md:rounded-xl md:border',
						'md:data-ending-style:translate-y-0 md:data-ending-style:scale-95 md:data-starting-style:translate-y-0 md:data-starting-style:scale-95',
						// reduced motion: no slide, growth or fade, it just appears
						'motion-reduce:transition-none motion-reduce:data-ending-style:translate-y-0 motion-reduce:data-ending-style:opacity-100 motion-reduce:data-starting-style:translate-y-0 motion-reduce:data-starting-style:opacity-100',
						className
					)}
					{...props}
				>
					{children}
					{showCloseButton && (
						<DialogPrimitive.Close
							data-slot="dialog-close"
							render={
								<Button
									variant="ghost"
									className="absolute top-5 right-5 bg-secondary"
									size="icon-sm"
								/>
							}
						>
							<LuX />
							<span className="sr-only">{t('COMMON.CLOSE')}</span>
						</DialogPrimitive.Close>
					)}
				</DialogPrimitive.Popup>
			</DialogPrimitive.Viewport>
		</DialogPortal>
	);
}

/**
 * The top area of the panel, for the title and description. Its right side
 * leaves room for the close button (`pr-16`: the button's 36 px, its 20 px
 * from the edge and a gap), so a long title wraps instead of running under
 * it (plan 10a: French "Paramètres de frappe" at 320 px did, measured;
 * Çatire's and upstream's don't leave it, K90).
 *
 * @param props.className - Extra classes, merged last.
 * @returns A `<div>`.
 */
function DialogHeader({ className, ...props }: ComponentProps<'div'>) {
	return (
		<div
			data-slot="dialog-header"
			className={cn('flex flex-col gap-1.5 p-6 pr-16', className)}
			{...props}
		/>
	);
}

/**
 * The bottom area of the panel, for its buttons: stacked on phones (the
 * main one on top), in a row on the right from `sm`.
 *
 * @param props.className - Extra classes, merged last.
 * @returns A `<div>`.
 */
function DialogFooter({ className, ...props }: ComponentProps<'div'>) {
	return (
		<div
			data-slot="dialog-footer"
			className={cn(
				'mt-auto flex flex-col-reverse gap-2 p-6 sm:flex-row sm:justify-end',
				className
			)}
			{...props}
		/>
	);
}

/**
 * The dialog's title. Screen readers use it as the dialog's name.
 *
 * @param props.className - Extra classes, merged last.
 * @returns A heading (`<h2>`).
 */
function DialogTitle({ className, ...props }: DialogPrimitive.Title.Props) {
	return (
		<DialogPrimitive.Title
			data-slot="dialog-title"
			className={cn(
				'label-tracking label-case font-heading text-lg font-semibold text-foreground',
				className
			)}
			{...props}
		/>
	);
}

/**
 * A sentence under the title. Screen readers read it after the name.
 *
 * @param props.className - Extra classes, merged last.
 * @returns A paragraph.
 */
function DialogDescription({
	className,
	...props
}: DialogPrimitive.Description.Props) {
	return (
		<DialogPrimitive.Description
			data-slot="dialog-description"
			className={cn(
				'mt-0.5 text-sm leading-relaxed text-muted-foreground',
				className
			)}
			{...props}
		/>
	);
}

export {
	Dialog,
	DialogTrigger,
	DialogClose,
	DialogPortal,
	DialogOverlay,
	DialogContent,
	DialogHeader,
	DialogFooter,
	DialogTitle,
	DialogDescription,
};
