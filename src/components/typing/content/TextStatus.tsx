import type { ReactNode } from 'react';

import {
	TEXT_SIZE,
	WINDOW_HEIGHT,
} from '@/components/typing/surface/surfaceText';
import { cn } from '@/lib/utils';
import type { TypingDisplay } from '@/types/localStorageTypes';

interface TextStatusProps {
	/** The display settings that size the text window. */
	display: Pick<TypingDisplay, 'visibleLines' | 'fontSize'>;
	/** The message: loading, not found, or a failure with Try Again. */
	children: ReactNode;
}

/**
 * What stands in the text's place while there's no text to type (plan
 * 11d): "Loading the article...", "This article wasn't found", or a
 * failure with Try Again. It takes the run's room, so nothing moves when
 * the text arrives (owner, 11d: 1a): the message in a box as tall as the
 * text window (its size, line height and lines), then empty room as tall
 * as what the run draws under the text, its progress bar, its length's
 * row, the credit's line and Restart (`e2e/articles.spec.ts` checks the
 * gear and the text's top don't move). The message is a status line, so
 * screen readers hear it change (a live region must be there before its
 * text changes: the loading message comes first).
 *
 * @param props.display - The window's lines and text size.
 * @param props.children - The message.
 * @returns The stand-in.
 */
export function TextStatus({ display, children }: TextStatusProps) {
	return (
		<div>
			<div
				role="status"
				className={cn(
					WINDOW_HEIGHT[display.visibleLines],
					TEXT_SIZE[display.fontSize],
					// after the size, as in the text window: a size sets its own
					'leading-relaxed'
				)}
			>
				<div className="text-base text-muted-foreground">{children}</div>
			</div>
			{/* each as tall as its part of the run, with the same margin */}
			<div aria-hidden="true" data-room="progress" className="mt-4 h-1" />
			<div aria-hidden="true" data-room="length" className="mt-2 h-5" />
			<div
				aria-hidden="true"
				data-room="credit"
				className="mt-6 h-5 md:mt-18"
			/>
			<div
				aria-hidden="true"
				data-room="restart"
				className="mt-10 h-9 md:mt-30"
			/>
		</div>
	);
}
