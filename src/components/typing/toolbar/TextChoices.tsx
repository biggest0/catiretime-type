import { type ReactNode, useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LuSearch } from 'react-icons/lu';
import { type To, useNavigate } from 'react-router-dom';

import { PageBar } from '@/components/layout/header/PageBar';
import {
	AttributionLine,
	type Credit,
} from '@/components/typing/content/AttributionLine';
import TypingSettingsDialog from '@/components/typing/settings/TypingSettingsDialog';
import TextSearch from '@/components/typing/toolbar/TextSearch';
import { Button } from '@/components/ui/Button';
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from '@/components/ui/Select';
import { PARENT_SITE } from '@/constants/site';
import { useChoicesPlace } from '@/hooks/useChoicesPlace';
import { typesCharacter } from '@/hooks/useTypeToFocus';
import { cn } from '@/lib/utils';
import { IN_PAGE_NAVIGATION } from '@/utils/a11y/inPageNavigation';

/**
 * The kinds of text the typing page offers: Prose and Poems are two (owner,
 * 12.5c: 1b), Drills the last (12.5e).
 */
export type ShownKind =
	'practice' | 'article' | 'quote' | 'prose' | 'poem' | 'drill';

/** Each kind, in the order listed, with its name and description. */
const KINDS = [
	{
		value: 'practice',
		label: 'TYPING.KIND_PRACTICE',
		description: 'TYPING.KIND_PRACTICE_HINT',
	},
	{
		value: 'article',
		label: 'TYPING.KIND_ARTICLE',
		description: 'TYPING.KIND_ARTICLE_HINT',
	},
	{
		value: 'quote',
		label: 'TYPING.KIND_QUOTE',
		description: 'TYPING.KIND_QUOTE_HINT',
	},
	{
		value: 'prose',
		label: 'TYPING.KIND_PROSE',
		description: 'TYPING.KIND_PROSE_HINT',
	},
	{
		value: 'poem',
		label: 'TYPING.KIND_POEM',
		description: 'TYPING.KIND_POEM_HINT',
	},
	{
		value: 'drill',
		label: 'TYPING.KIND_DRILL',
		description: 'TYPING.KIND_DRILL_HINT',
	},
] as const;

interface TextChoicesProps {
	/** The kind of the text shown (or asked for, while it loads). */
	kind: ShownKind;
	/** The search on (the address's, `readSearch`), or `null`. */
	search: string | null;
	/**
	 * Each kind's address with a search, or none: where choosing it, a
	 * search or clearing it goes.
	 */
	addressOf: (kind: ShownKind, search: string | null) => To;
	/** Told when a search is sent: the page then focuses the text (11g: 3a). */
	onSearch: () => void;
	/**
	 * The text's credits, shown in the line under the row (an article's);
	 * none: the kind's description there.
	 */
	credits?: readonly Credit[];
	/**
	 * The kind's own choices, drawn in the search's place: a kind with them
	 * has no search (a drill's lesson, 12.5e: `DrillOptions`).
	 */
	options?: ReactNode;
	/**
	 * The kind's choices for its texts (12.13: News' paragraphs): in the
	 * header's bar's row where they fit, after the search, else on their own
	 * line above the text's line.
	 */
	choices?: ReactNode;
}

/**
 * The row of choices (plan D21, 11g-3a, 11g-3b), in the header's bar
 * under the brand row since 0.7.1 (owner: "the page's choices in a bar
 * under the brand row"; `PageBar`, a portal: drawn there, still this
 * component's): the kind of text on the left, a dropdown (owner, 11g-3: 1a, as
 * more kinds join in Phase 12: Practice and News so far, 11g: 1b), then the
 * search (`TextSearch`), and on the right the settings' gear
 * (`TypingSettingsDialog`; owner, 10a). New Text is under the text, beside
 * Restart (owner, 0.7.1: `TypingToolbar`). In the page, at its top, the text's
 * own line (owner, 0.7.1: "right below the header but still spaced from the
 * actual typing text"): an article's credit ("From Çatire Time: A · B",
 * `AttributionLine`), or what the kind is (owner, 11g: "default type practice
 * text or something like that") for a Practice text and while an article is on
 * its way, so the credit takes its place, one line for another, and nothing
 * moves. The kind's description is the dropdown's for screen readers either way
 * (a hidden copy while the credit shows).
 *
 * Choosing a kind goes to its address, so one of its texts comes (one not
 * seen yet, at random): a new history entry, so Back returns to the text
 * before. It's the page's own change (`IN_PAGE_NAVIGATION`): focus stays
 * on the dropdown (moving it at each arrow key would make the next one
 * useless: WCAG 3.2.2), and the page doesn't scroll. A letter typed on
 * the dropdown goes to the text (`data-letters-to-text`, read by
 * `useTypeToFocus`): a dropdown picks an option by its first letter, and
 * a visitor starting to type would switch kinds without meaning to.
 *
 * **The search** (11g-3b) searches the kind shown, and stays when the kind
 * changes (owner, 11g-3b: 3a) and with New Text: each gives another match.
 * Sent, it's a new entry too, the page's own change, and the page puts
 * focus in the text once it comes (`onSearch`; owner, 11g: 3a); cleared
 * (✕, or an empty search), focus goes back to the field, or on a phone to
 * its 🔍 button.
 *
 * The row stays one line on a phone (owner, 11g-3: 2b): the search sits
 * behind a 🔍 button there (owner, 11g-3b: 1a; always shown from tablet
 * width). Opened, or with a search on, the field takes the row's place
 * (2a): the kind and the gear make room until it's closed or cleared.
 *
 * **A kind's own choices** (`options`, 12.5e: a drill's lesson; owner, 1a)
 * take the search's place, between the kind and the gear, on every
 * screen: a drill has no search (its text is letter groups), so neither
 * the field nor its 🔍 is drawn. On a phone they shrink to the room left,
 * their text cut with "…", unless the kind's choices for its texts share
 * the row with them (12.13c: a drill's lengths), when they keep their own
 * width, so the room the row leaves is measured as it is.
 *
 * **The kind's choices for its texts** (`choices`, owner, 12.13: "if news is
 * selected, it should have another selection bar there"; News' paragraphs,
 * `ParagraphsChoice`) go in the bar's row after the search, 8 px after it as
 * it is after the kind (the row's gap), **wherever their closed box fits**
 * (owner, 12.13a: "Row where it fits"; `useChoicesPlace`, measured on the
 * screen: News' from 768 px in every language and style, in English on most
 * phones), else on their own line in the page, above the text's line. One
 * copy is drawn, where the room puts it. Opened wider than the row leaves
 * them, they take the row (`ToolbarChoice`'s `data-takes-row`, which the row
 * reads: its other items hidden until they close), as the phone's search
 * does; the phone's search, open, hides them in the row.
 *
 * @param props.kind - The kind of the text shown.
 * @param props.search - The search on.
 * @param props.addressOf - Each kind's address, with a search or none.
 * @param props.onSearch - Told when a search is sent.
 * @param props.credits - The text's credits, if it has any.
 * @param props.options - The kind's own choices, if it has any.
 * @param props.choices - The kind's choices for its texts, if it has any.
 * @returns The row, drawn in the header's bar, and the text's line.
 */
export default function TextChoices({
	kind,
	search,
	addressOf,
	onSearch,
	credits = [],
	options,
	choices,
}: TextChoicesProps) {
	const { t } = useTranslation();
	const navigate = useNavigate();
	const id = useId();
	const descriptionId = `${id}-description`;
	const searchId = `${id}-search`;
	const shown = KINDS.find((option) => option.value === kind) ?? KINDS[0];
	const description = t(shown.description, { parentSite: PARENT_SITE.name });
	// the search opened on a phone (from md it's always shown)
	const [open, setOpen] = useState(false);
	const [returnFocus, setReturnFocus] = useState(false);
	const inputRef = useRef<HTMLInputElement>(null);
	const openRef = useRef<HTMLButtonElement>(null);
	// a kind with its own choices has no search (12.5e)
	const searchable = options === undefined;
	// the kind's choices for its texts: in the row where they fit (12.13a)
	// elements as state, set by their refs: the row is drawn a render later
	// (the header's bar), and the choices' box moves (useChoicesPlace)
	const [row, setRow] = useState<HTMLDivElement | null>(null);
	const [choicesBox, setChoicesBox] = useState<HTMLDivElement | null>(null);
	const choicesInRow = useChoicesPlace(row, choicesBox);
	// on a phone, the field takes the row while open or with a search on
	const searchShown = searchable && (open || search !== null);

	// opened: focus in the field
	useEffect(() => {
		if (open) inputRef.current?.focus();
	}, [open]);

	// closed or cleared: focus back on the field where it's still drawn
	// (from md), else on its 🔍 button
	useEffect(() => {
		if (!returnFocus) return;
		setReturnFocus(false);
		const field = inputRef.current;
		if (field && field.offsetParent !== null) field.focus();
		else openRef.current?.focus();
	}, [returnFocus]);

	/**
	 * Goes to an address as the page's own change: a new entry, focus and
	 * scroll left as they are.
	 *
	 * @param to - Where.
	 */
	const go = (to: To) => navigate(to, { state: IN_PAGE_NAVIGATION });

	/** Clears the search: the kind's texts again, the field closed. */
	const clear = () => {
		go(addressOf(shown.value, null));
		setOpen(false);
		setReturnFocus(true);
	};

	/**
	 * A search sent from the field: another match, or the search cleared.
	 *
	 * @param next - What to search for, or `null` for nothing.
	 */
	const submit = (next: string | null) => {
		if (next === null) {
			if (search !== null) clear();
			return;
		}
		onSearch();
		go(addressOf(shown.value, next));
		setOpen(false);
	};

	// one line, as the credit in its place: cut with "…" where it doesn't fit
	// (a quote's, the owner's wording, 12.5b), so the text doesn't move when a
	// credit takes its place; the whole in the dropdown's list and for screen
	// readers
	const descriptionLine = (
		<p id={descriptionId} className="truncate text-sm text-muted-foreground">
			{description}
		</p>
	);

	return (
		<>
			<PageBar>
				{/* a toolbar's row (data-toolbar-row): a choice opened too wide
				    for it takes it (data-takes-row), the rest hidden meanwhile */}
				<div
					ref={setRow}
					data-toolbar-row=""
					className="flex items-center gap-2 [&:has([data-takes-row])>:not(:has([data-takes-row]))]:hidden"
				>
					<div className={cn(searchShown && 'max-md:hidden')}>
						<Select
							items={KINDS.map((option) => ({
								value: option.value,
								label: t(option.label),
							}))}
							value={shown.value}
							// the kind picked, found in the list: its value has the kinds'
							// own type, with no cast; the search kept (3a)
							onValueChange={(value) => {
								const picked = KINDS.find((option) => option.value === value);
								if (picked) go(addressOf(picked.value, search));
							}}
						>
							<SelectTrigger
								aria-label={t('TYPING.KIND')}
								aria-describedby={descriptionId}
								data-letters-to-text=""
								// a letter goes to the text, not to choosing a kind by it
								// (base-ui's closed-trigger typeahead commits one)
								onKeyDown={(event) => {
									if (typesCharacter(event)) event.preventBaseUIHandler();
								}}
							>
								<SelectValue />
							</SelectTrigger>
							<SelectContent>
								{KINDS.map((option) => (
									<SelectItem
										key={option.value}
										value={option.value}
										description={t(option.description, {
											parentSite: PARENT_SITE.name,
										})}
									>
										{t(option.label)}
									</SelectItem>
								))}
							</SelectContent>
						</Select>
					</div>
					{shown.value !== 'drill' && searchable ? (
						<TextSearch
							id={searchId}
							kind={shown.value}
							search={search}
							shownOnPhone={searchShown}
							inputRef={inputRef}
							onSubmit={submit}
							onClear={clear}
							onClose={() => {
								setOpen(false);
								setReturnFocus(true);
							}}
						/>
					) : (
						// the kind's own choices, shrinking with the row on a phone;
						// at their own width while the choices share the row: shrunk,
						// they'd leave the choices room the row hasn't (12.13c)
						<div
							className={cn(
								'flex',
								choices && choicesInRow ? 'shrink-0' : 'min-w-0'
							)}
						>
							{options}
						</div>
					)}
					{/* the kind's choices for its texts, where they fit (12.13a):
					    the row's gap before them, as before the search; hidden
					    while the phone's search takes the row. Never shrunk
					    (shrink-0): a choice wraps where its line is too narrow,
					    and in the row it must stay one line, so that opened too
					    wide it takes the row (12.13b: shrunk, it wrapped in the
					    header instead, 66 px tall). Several (a drill's three,
					    12.13c) 8 px apart, as the row's items; one taking the
					    row hides the others here too */}
					{choices && choicesInRow && (
						<div
							ref={setChoicesBox}
							className={cn(
								'flex shrink-0 items-center gap-2 [&:has([data-takes-row])>:not([data-takes-row])]:hidden',
								searchShown && 'max-md:hidden'
							)}
						>
							{choices}
						</div>
					)}
					<div
						className={cn(
							'ml-auto flex items-center gap-2',
							searchShown && 'max-md:hidden'
						)}
					>
						{/* the search's way in on a phone */}
						{searchable && (
							<Button
								ref={openRef}
								type="button"
								variant="ghost"
								size="icon-sm"
								aria-label={t('TYPING.SEARCH')}
								title={t('TYPING.SEARCH')}
								aria-expanded={searchShown}
								aria-controls={searchId}
								className="md:hidden"
								onClick={() => setOpen(true)}
							>
								<LuSearch aria-hidden="true" />
							</Button>
						)}
						<TypingSettingsDialog />
					</div>
				</div>
			</PageBar>
			{/* room under it before the text (owner, after 11g-3b), three times
			    as much from tablet width (owner, 2026-12-27), where the page
			    centres the text in the room left; on a phone as before, so the
			    text stays above the keyboard */}
			<div className="mb-6 md:mb-18">
				{/* the kind's choices for its texts where the row hasn't the
				    room: a line of their own above the text's line, 8 px
				    apart as in the row (gap-x-4 until 12.13c). As wide as
				    they are (w-fit, up to the line): useChoicesPlace measures
				    this box, and as wide as the line it never fitted the row
				    again once the window widened (the owner's bug, 12.13c) */}
				{choices && !choicesInRow && (
					<div
						ref={setChoicesBox}
						className="mb-2 flex w-fit max-w-full flex-wrap items-center gap-2"
					>
						{choices}
					</div>
				)}
				{credits.length > 0 ? (
					<>
						{/* the dropdown's description, for screen readers */}
						<span id={descriptionId} hidden>
							{description}
						</span>
						<AttributionLine credits={credits} />
					</>
				) : (
					descriptionLine
				)}
			</div>
		</>
	);
}
