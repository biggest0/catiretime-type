import { useId, useLayoutEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LuChevronDown, LuChevronUp } from 'react-icons/lu';

import { SectionErrorMessage } from '@/components/common/feedback/SectionErrorMessage';
import { cn } from '@/lib/utils';

interface ReadMoreProps {
	/** What shows while it's shut: a passage's excerpt, a lesson's opening. */
	shut: string;
	/** Whether there's more to read than that; no button when there isn't. */
	more: boolean;
	/**
	 * The whole text, one string per paragraph (a poem's stanza with its
	 * lines joined by `\n`); none while it's on its way.
	 */
	paragraphs?: readonly string[];
	/** What its card is named by, in the button's name ("Read More: <name>"). */
	name: string;
	/** Told the first time it's opened: ask for the text then. */
	onOpen?: () => void;
	/** The text is on its way. */
	loading?: boolean;
	/** The text failed to come. */
	failed?: boolean;
	/** Try Again's: ask for the text again. */
	onRetry?: () => void;
}

/**
 * A text on a Browse card that opens whole in its place (plan 12.5i-2c;
 * owner: 1a, 2a, 3 "Read more", 4a; shared since 12.5i-3, its second user
 * a drill lesson): what it shows shut, and, when there's more, **Read
 * More** under it, which shows every paragraph in that place, a poem's
 * lines as lines; the same button, Show Less, closes it and is kept in
 * view (the text above it shrinks). The disclosure pattern: the button says
 * whether it's open (`aria-expanded`) and what it opens (`aria-controls`),
 * named for its card. The text comes from its caller: given whole (a
 * lesson's), or asked for once it's first opened (`onOpen`, a passage's:
 * `PassageText`), the shut text staying while it loads, with a status
 * line, and a failure saying so with Try Again.
 *
 * @param props.shut - The text shown shut.
 * @param props.more - Whether there's more.
 * @param props.paragraphs - The whole text, once it's there.
 * @param props.name - What its card is named by.
 * @param props.onOpen - Told when it's first opened.
 * @param props.loading - Whether the text is on its way.
 * @param props.failed - Whether it failed to come.
 * @param props.onRetry - Asks for it again.
 * @returns The text and its button.
 */
export function ReadMore({
	shut,
	more,
	paragraphs,
	name,
	onOpen,
	loading = false,
	failed = false,
	onRetry,
}: ReadMoreProps) {
	const { t } = useTranslation();
	const [open, setOpen] = useState(false);
	const [told, setTold] = useState(false);
	const textId = useId();
	const button = useRef<HTMLButtonElement>(null);
	const closing = useRef(false);
	const shown = open ? paragraphs : undefined;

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
		if (!open && !told) {
			setTold(true);
			onOpen?.();
		}
		setOpen(!open);
	};

	/** Try Again: asks again; focus to the button, as Try Again goes. */
	const retry = () => {
		onRetry?.();
		button.current?.focus();
	};

	return (
		<>
			<div id={textId}>
				{shown ? (
					shown.map((paragraph, index) => (
						// a poem's lines, joined by line breaks, drawn as lines
						<p
							key={index}
							className={cn(index > 0 && 'mt-3', 'whitespace-pre-line')}
						>
							{paragraph}
						</p>
					))
				) : (
					<p>{shut}</p>
				)}
			</div>
			{more && (
				<>
					{/* always there, so screen readers hear it change */}
					<div role="status" className="text-sm not-empty:mt-2">
						{open && !shown && loading && t('PAGES.BROWSE.TEXT_LOADING')}
					</div>
					{open && !shown && !loading && failed && (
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
