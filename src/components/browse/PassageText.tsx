import { skipToken } from '@reduxjs/toolkit/query/react';
import { useId, useLayoutEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LuChevronDown, LuChevronUp } from 'react-icons/lu';

import { SectionErrorMessage } from '@/components/common/feedback/SectionErrorMessage';
import { cn } from '@/lib/utils';
import { useGetPassageQuery } from '@/store/api/passageEndpoints';
import type { PassageInfo } from '@/types/passageTypes';

/** What the backend ends a cut excerpt with, and only a cut one (handoff §22). */
const CUT_MARK = '…';

interface PassageTextProps {
	/** The passage, as a list gives it: its excerpt, not its text. */
	passage: PassageInfo;
	/** What its card is named by, in the button's name ("Read More: <name>"). */
	name: string;
}

/**
 * A passage's text on a Browse card (plan 12.5i-2c; owner: 1a, 2a, 3 "Read
 * more", 4a): its excerpt, and, when the excerpt was cut (it ends in "…",
 * the backend's sign of it), **Read More** under it, which opens the whole
 * text in the excerpt's place, a poem line by line, each stanza its own
 * paragraph; the same button, Show Less, closes it again. The text is asked
 * for only then, by its id (`getPassage`, the typing page's own request, so
 * its Type This then finds it cached), once. The disclosure pattern: the
 * button says whether it's open (`aria-expanded`) and what it opens
 * (`aria-controls`), named for its card ("Read More: Notes from the Third
 * Floor"), so ten of them can be told apart. While the text loads the
 * excerpt stays, with a status line; a failure says so, with Try Again.
 *
 * @param props.passage - The passage.
 * @param props.name - What its card is named by.
 * @returns The text and its button.
 */
export function PassageText({ passage, name }: PassageTextProps) {
	const { t } = useTranslation();
	const [open, setOpen] = useState(false);
	const textId = useId();
	const button = useRef<HTMLButtonElement>(null);
	const closing = useRef(false);
	const whole = useGetPassageQuery(open ? passage.id : skipToken);
	const paragraphs = open ? whole.currentData?.paragraphs : undefined;
	const cut = passage.excerpt.endsWith(CUT_MARK);

	// closed: the text above the button shrinks, which can leave it above
	// the screen; bring it back into view (nothing moves if it's in view)
	useLayoutEffect(() => {
		if (!closing.current) return;
		closing.current = false;
		button.current?.scrollIntoView({ block: 'nearest' });
	}, [open]);

	/** Read More or Show Less: opens or closes the whole text. */
	const toggle = () => {
		closing.current = open;
		setOpen(!open);
	};

	/** Try Again: asks again; focus to the button, as Try Again goes. */
	const retry = () => {
		void whole.refetch();
		button.current?.focus();
	};

	return (
		<>
			<div id={textId}>
				{paragraphs ? (
					paragraphs.map((paragraph, index) => (
						// a poem's lines, joined by line breaks, drawn as lines
						<p
							key={index}
							className={cn(index > 0 && 'mt-3', 'whitespace-pre-line')}
						>
							{paragraph}
						</p>
					))
				) : (
					<p>{passage.excerpt}</p>
				)}
			</div>
			{cut && (
				<>
					{/* always there, so screen readers hear it change */}
					<div role="status" className="text-sm not-empty:mt-2">
						{open &&
							!whole.currentData &&
							whole.isFetching &&
							t('PAGES.BROWSE.TEXT_LOADING')}
					</div>
					{open && !whole.currentData && !whole.isFetching && whole.isError && (
						<SectionErrorMessage
							className="mt-2 text-sm"
							message={t('COMMON.LOAD_ERROR')}
							onRetry={retry}
						/>
					)}
					{/* a quiet button in the text's type: the recipe's link look is
					    underlined and in the labels' capitals */}
					<button
						ref={button}
						type="button"
						aria-expanded={open}
						aria-controls={textId}
						aria-label={t(
							open
								? 'PAGES.BROWSE.SHOW_LESS_NAMED'
								: 'PAGES.BROWSE.READ_MORE_NAMED',
							{ title: name }
						)}
						onClick={toggle}
						className="mt-2 inline-flex cursor-pointer items-center gap-1 text-sm text-brand hover:underline"
					>
						{t(open ? 'PAGES.BROWSE.SHOW_LESS' : 'PAGES.BROWSE.READ_MORE')}
						{open ? (
							<LuChevronUp aria-hidden="true" />
						) : (
							<LuChevronDown aria-hidden="true" />
						)}
					</button>
				</>
			)}
		</>
	);
}
