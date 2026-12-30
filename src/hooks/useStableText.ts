import { useState } from 'react';

import type { TypingContent } from '@/hooks/useTypingContent';

/** A ready text, as the page last gave it to the run, and what asked for it. */
interface Kept {
	content: Extract<TypingContent, { status: 'ready' }>;
	identity: string;
}

/**
 * Keeps a finished run's text on the page when only the language changes
 * (plan 11h; owner: 2a, "results stay": Restart or Next then gives the new
 * language). The page's text changes with its language (the address's),
 * and a new text starts a new run at once (`useTypingSession`), which
 * would replace the results. So while the run is finished and the same
 * text is asked for (`identity`: the kind, the id, the paragraph, the
 * count, never the language), the text the run was
 * typed on is given back, the same arrays. Anything else goes through at
 * once: mid-run, a new language starts the run again in it (owner, 11h:
 * 1b, "they deliberately selected the language change"), and Next, a new
 * count or Restart give the new text. The same text given again (the same
 * segments array: a quote or a passage, in one language) goes through
 * too, finished or not: what comes with it may be newer, a work's next
 * passage for Next, its list come after the text (plan 12.5c).
 *
 * @param content - What the address asks for now (`useTypingContent`).
 * @param identity - What text is asked for, without its language.
 * @param finished - Whether the run on screen is finished
 *   (`TypingPractice`'s `onFinishedChange`).
 * @returns The content to show: the finished run's, or `content`.
 */
export function useStableText(
	content: TypingContent,
	identity: string,
	finished: boolean
): TypingContent {
	const [kept, setKept] = useState<Kept | null>(null);
	const holding = finished && kept !== null && kept.identity === identity;

	// remember the text given to the run, while nothing holds it (adjusting
	// state while rendering: React draws again at once, before the screen)
	if (
		!holding &&
		content.status === 'ready' &&
		(kept === null ||
			kept.content.segments !== content.segments ||
			kept.identity !== identity)
	) {
		setKept({ content, identity });
	}

	// the same text, ready: given as it is now, with what came since
	const sameText =
		content.status === 'ready' && content.segments === kept?.content.segments;
	return holding && !sameText ? kept.content : content;
}
