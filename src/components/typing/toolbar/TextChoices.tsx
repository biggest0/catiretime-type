import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LuChevronDown, LuSearch, LuShuffle } from 'react-icons/lu';
import { Link, type To, useNavigate } from 'react-router-dom';

import TypingSettingsDialog from '@/components/typing/settings/TypingSettingsDialog';
import TextSearch from '@/components/typing/toolbar/TextSearch';
import { Button } from '@/components/ui/Button';
import { buttonVariants } from '@/components/ui/buttonVariants';
import { PARENT_SITE } from '@/constants/site';
import { cn } from '@/lib/utils';
import { IN_PAGE_NAVIGATION } from '@/utils/a11y/inPageNavigation';

/** The kinds of text the typing page offers so far (Phase 12 adds more). */
export type ShownKind = 'practice' | 'article';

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
] as const;

interface TextChoicesProps {
	/** The kind of the text shown (or asked for, while it loads). */
	kind: ShownKind;
	/** The search on (the address's, `readSearch`), or `null`. */
	search: string | null;
	/**
	 * Each kind's address with a search, or none: where choosing it, New
	 * Text, a search or clearing it goes.
	 */
	addressOf: (kind: ShownKind, search: string | null) => To;
	/** Told when a search is sent: the page then focuses the text (11g: 3a). */
	onSearch: () => void;
}

/**
 * The row above the text (plan D21, 11g-3a, 11g-3b): the kind of text on
 * the left, a dropdown (owner, 11g-3: 1a, as more kinds join in Phase 12:
 * Practice and News so far, 11g: 1b), then the search (`TextSearch`), and
 * on the right New Text then the settings' gear (`TypingSettingsDialog`;
 * owner, 10a). Under it, what the kind is, in a line (owner, 11g: "default
 * type practice text or something like that"), which is also the
 * dropdown's description for screen readers.
 *
 * Choosing a kind goes to its address, and New Text to the kind's own
 * again, so another of its texts comes (one not seen yet, at random): a
 * new history entry each, so Back returns to the text before. Both are the
 * page's own changes (`IN_PAGE_NAVIGATION`): focus stays where it is, on
 * the dropdown (moving it at each arrow key would make the next one
 * useless: WCAG 3.2.2) or on New Text (press it again for another), and
 * the page doesn't scroll. A letter typed on the dropdown goes to the
 * text (`data-letters-to-text`, read by `useTypeToFocus`): a dropdown
 * picks an option by its first letter, and a visitor starting to type
 * would switch kinds without meaning to.
 *
 * **The search** (11g-3b) searches the kind shown, and stays when the kind
 * changes (owner, 11g-3b: 3a) and with New Text: each gives another match.
 * Sent, it's a new entry too, the page's own change, and the page puts
 * focus in the text once it comes (`onSearch`; owner, 11g: 3a); cleared
 * (✕, or an empty search), focus goes back to the field, or on a phone to
 * its 🔍 button.
 *
 * The row stays one line on a phone (owner, 11g-3: 2b): New Text shows its
 * icon alone there, its name kept for screen readers, and the search sits
 * behind a 🔍 button (owner, 11g-3b: 1a; always shown from tablet width).
 * Opened, or with a search on, the field takes the row's place (2a): the
 * kind, New Text and the gear make room until it's closed or cleared.
 *
 * @param props.kind - The kind of the text shown.
 * @param props.search - The search on.
 * @param props.addressOf - Each kind's address, with a search or none.
 * @param props.onSearch - Told when a search is sent.
 * @returns The row and its description.
 */
export default function TextChoices({
	kind,
	search,
	addressOf,
	onSearch,
}: TextChoicesProps) {
	const { t } = useTranslation();
	const navigate = useNavigate();
	const id = useId();
	const selectId = `${id}-kind`;
	const descriptionId = `${id}-description`;
	const searchId = `${id}-search`;
	const shown = KINDS.find((option) => option.value === kind) ?? KINDS[0];
	// the search opened on a phone (from md it's always shown)
	const [open, setOpen] = useState(false);
	const [returnFocus, setReturnFocus] = useState(false);
	const inputRef = useRef<HTMLInputElement>(null);
	const openRef = useRef<HTMLButtonElement>(null);
	// on a phone, the field takes the row while open or with a search on
	const searchShown = open || search !== null;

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

	return (
		// room under it before the text (owner, after 11g-3b), three times
		// as much from tablet width (owner, 2026-12-27); on a phone as before,
		// so the text stays above the keyboard
		<div className="mb-6 md:mb-18">
			<div className="flex items-center gap-2">
				<div className={cn('relative', searchShown && 'max-md:hidden')}>
					<label htmlFor={selectId} className="sr-only">
						{t('TYPING.KIND')}
					</label>
					<select
						id={selectId}
						aria-describedby={descriptionId}
						data-letters-to-text=""
						value={shown.value}
						// the kind picked, found in the list: its value has the kinds'
						// own type, with no cast; the search kept (3a)
						onChange={(event) => {
							const picked = KINDS.find(
								(option) => option.value === event.target.value
							);
							if (picked) go(addressOf(picked.value, search));
						}}
						className="h-9 cursor-pointer appearance-none rounded-lg bg-muted pr-9 pl-3 text-sm font-medium text-foreground forced-colors:border"
					>
						{KINDS.map((option) => (
							<option key={option.value} value={option.value}>
								{t(option.label)}
							</option>
						))}
					</select>
					<LuChevronDown
						aria-hidden="true"
						className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground"
					/>
				</div>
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
				<div
					className={cn(
						'ml-auto flex items-center gap-2',
						searchShown && 'max-md:hidden'
					)}
				>
					{/* the search's way in on a phone */}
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
					<Link
						to={addressOf(shown.value, search)}
						state={IN_PAGE_NAVIGATION}
						className={cn(
							buttonVariants({ variant: 'outline', size: 'sm' }),
							// its icon alone on a phone: as much room each side
							'max-sm:pr-3'
						)}
					>
						<LuShuffle aria-hidden="true" data-icon="inline-start" />
						<span className="sr-only sm:not-sr-only">
							{t('TYPING.NEW_TEXT')}
						</span>
					</Link>
					<TypingSettingsDialog />
				</div>
			</div>
			<p id={descriptionId} className="mt-1 text-sm text-muted-foreground">
				{t(shown.description, { parentSite: PARENT_SITE.name })}
			</p>
		</div>
	);
}
