import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { LuArrowRight, LuRotateCcw, LuShuffle } from 'react-icons/lu';
import { Link, type To } from 'react-router-dom';

import { Button } from '@/components/ui/Button';
import { buttonVariants } from '@/components/ui/buttonVariants';
import { cn } from '@/lib/utils';
import { IN_PAGE_NAVIGATION } from '@/utils/a11y/inPageNavigation';

/**
 * What Next does (plan 11e, 11g): go to an address (an article's next
 * paragraphs, or Practice, where the page picks a text not seen yet),
 * drawn as a link, so Back returns. Every text has an address since 11g,
 * so there is no button form any more (the second backup text had none).
 */
export type NextAction = { to: To };

interface TypingToolbarProps {
	/** Starts the run again: the same text, from its first character. */
	onRestart: () => void;
	/** What Next does; no Next without it (before the finish). */
	next?: NextAction;
	/** Where New Text goes; no New Text without it (after the finish). */
	newText?: To;
	/** Told when New Text is pressed. */
	onNewText?: () => void;
	/** Puts focus on New Text as it's shown: the text it asked for came. */
	focusNewText?: boolean;
	/**
	 * The run is finished: under its results, 40 px above on every screen
	 * (owner, 12.5j-5: "doesn't need to be so spaced apart"), so they fit
	 * the room the text had.
	 */
	finished?: boolean;
}

/**
 * The run's controls (plan 9.3h, 11e, 0.7.1): Restart, which Esc also does,
 * then New Text before and during the run, Next once it's finished (owner,
 * 0.7.1: "when the typing is finished it should just be restart or next,
 * while during typing or on the initial typing page it should be restart
 * and new text"). The caller gives one or the other. Under the text and its
 * length, centred, with room above it so it's easy to spot and not taken
 * for part of the text (owner, 9.3h: 40 px; 120 px from tablet width,
 * owner, 2026-12-27: "3x more"); outline buttons, whose border shows
 * they're controls. After the field in the page's order: Tab from the
 * field lands on Restart, then the next (plan 9.1b).
 *
 * Both others are links, announced as such, which can open in a tab. Next
 * goes to the next text (Back then returns), focus to the new page's
 * heading. New Text goes to another text of the kind shown, as the page's
 * own change (`IN_PAGE_NAVIGATION`): a new entry, focus kept on it and the
 * page where it is, so it can be pressed again. When its text has to load
 * (an article), the run, and New Text with it, leaves the page meanwhile:
 * the page then asks for focus on the new New Text once the text comes
 * (`focusNewText`), as a search asks for it in the text. The buttons wrap
 * onto two lines where they don't fit side by side. The settings are a
 * gear at the right end of the header's bar (owner, 10a; above the text
 * until 0.7.1), and no setting gets its own button on the page (owner,
 * 10h).
 *
 * @param props - What Restart calls, what Next does, where New Text goes,
 *   who to tell when it's pressed, whether to focus it, and whether the
 *   run is finished.
 * @returns The controls.
 */
export default function TypingToolbar({
	onRestart,
	next,
	newText,
	onNewText,
	focusNewText = false,
	finished = false,
}: TypingToolbarProps) {
	const { t } = useTranslation();
	const look = buttonVariants({ variant: 'outline', size: 'sm' });
	const newTextRef = useRef<HTMLAnchorElement>(null);

	// the text New Text asked for came: focus on it again, to press it again
	useEffect(() => {
		if (focusNewText) newTextRef.current?.focus();
	}, [focusNewText]);

	return (
		<div
			className={cn(
				'mt-10 flex flex-wrap justify-center gap-3',
				!finished && 'md:mt-30'
			)}
		>
			<Button type="button" variant="outline" size="sm" onClick={onRestart}>
				<LuRotateCcw aria-hidden="true" data-icon="inline-start" />
				{t('TYPING.RESTART')}
			</Button>
			{newText !== undefined && (
				<Link
					ref={newTextRef}
					to={newText}
					state={IN_PAGE_NAVIGATION}
					className={look}
					onClick={onNewText}
				>
					<LuShuffle aria-hidden="true" data-icon="inline-start" />
					{t('TYPING.NEW_TEXT')}
				</Link>
			)}
			{next && (
				<Link to={next.to} className={look}>
					{t('TYPING.NEXT')}
					<LuArrowRight aria-hidden="true" data-icon="inline-end" />
				</Link>
			)}
		</div>
	);
}
