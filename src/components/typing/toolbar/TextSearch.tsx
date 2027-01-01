import { type RefObject, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LuSearch, LuX } from 'react-icons/lu';

import { Button } from '@/components/ui/Button';
import { TYPING_QUERY } from '@/constants/routes';
import { cn } from '@/lib/utils';
import { cleanSearch, SEARCH_MAX_LENGTH } from '@/utils/typing/typingQuery';

/** The field's name for each kind, its hint the same words. */
const SEARCH_NAMES = {
	practice: 'TYPING.SEARCH_PRACTICE',
	article: 'TYPING.SEARCH_ARTICLE',
	quote: 'TYPING.SEARCH_QUOTE',
	prose: 'TYPING.SEARCH_PROSE',
	poem: 'TYPING.SEARCH_POEM',
} as const;

interface TextSearchProps {
	/** The form's id (the phone's 🔍 button names it as what it opens). */
	id: string;
	/** The kind shown: the field's name. */
	kind: keyof typeof SEARCH_NAMES;
	/** The search on (the address's), or `null`. */
	search: string | null;
	/** Whether it's shown on a phone: opened, or a search on. */
	shownOnPhone: boolean;
	/** The field, for the row to put focus in. */
	inputRef: RefObject<HTMLInputElement | null>;
	/** Told what to search for (`cleanSearch`ed; `null` for nothing). */
	onSubmit: (search: string | null) => void;
	/** ✕ with a search on: clears it. */
	onClear: () => void;
	/** ✕ on a phone with none on: closes the field. */
	onClose: () => void;
}

/**
 * The search in the row of choices, in the header's bar (plan 11g-3b,
 * 0.7.1): a field named for the kind shown ("Search the news", "Search
 * Practice texts"; its hint the same words, as it has no room for a visible
 * label), with its icons inside its box (owner, 0.7.1): 🔍 at its start,
 * drawn only (Enter, or a phone's Search key, sends: a form of one field
 * sends on Enter, HTML's implicit submission), and ✕ at its end once
 * something's typed or a search is on: "Clear the search" (with one on,
 * it's cleared; with only text typed, the field is emptied, focus kept in
 * it), or "Close the search" on a phone's open field with nothing in it.
 * It holds 200 characters (the backend's, `SEARCH_MAX_LENGTH`), and what's
 * sent is `cleanSearch`ed; a `<form>` with `role="search"`, so screen
 * readers list it as the page's search.
 *
 * Always shown from tablet width, about 320 px wide beside the kind (owner,
 * 11g-3b: 1a; 0.7.1); on a phone only once opened or with a search on (2a:
 * the row then holds it alone, across it). The text typed starts as the
 * search on, and goes back to it when another comes (adjusting state while
 * rendering).
 *
 * @param props - Its id, the kind, the search, whether it shows on a
 *   phone, its field's ref, and what to tell.
 * @returns The form.
 */
export default function TextSearch({
	id,
	kind,
	search,
	shownOnPhone,
	inputRef,
	onSubmit,
	onClear,
	onClose,
}: TextSearchProps) {
	const { t } = useTranslation();
	const [draft, setDraft] = useState(search ?? '');
	const [shownSearch, setShownSearch] = useState(search);
	// another search on (or none): the field shows it
	if (search !== shownSearch) {
		setShownSearch(search);
		setDraft(search ?? '');
	}
	const name = t(SEARCH_NAMES[kind]);
	const searching = search !== null;
	const typed = draft !== '';
	// ✕: clear (a search on, or text typed), or close (a phone, nothing in it)
	const clears = searching || typed;
	const xName = t(clears ? 'TYPING.SEARCH_CLEAR' : 'TYPING.SEARCH_CLOSE');

	return (
		<form
			id={id}
			role="search"
			onSubmit={(event) => {
				event.preventDefault();
				onSubmit(cleanSearch(draft));
			}}
			className={cn(
				'relative min-w-0 items-center md:flex md:w-80 md:shrink-0',
				// across the row on a phone only: from md it keeps its width, never
				// squeezed by the kind's choices beside it (which measure the room
				// it leaves: useChoicesPlace)
				shownOnPhone ? 'flex max-md:flex-1' : 'max-md:hidden'
			)}
		>
			{/* drawn only, over the field's start: Enter sends */}
			<LuSearch
				aria-hidden="true"
				className="pointer-events-none absolute left-3 size-4 text-muted-foreground"
			/>
			<input
				ref={inputRef}
				type="search"
				name={TYPING_QUERY.SEARCH}
				value={draft}
				onChange={(event) => setDraft(event.target.value)}
				maxLength={SEARCH_MAX_LENGTH}
				aria-label={name}
				placeholder={name}
				autoComplete="off"
				enterKeyHint="search"
				// room for the icons over it; the browser's own ✕ hidden: the
				// form has its own
				className="h-9 w-full min-w-0 flex-1 truncate rounded-lg bg-muted pr-9 pl-9 text-sm text-foreground placeholder:text-placeholder forced-colors:border [&::-webkit-search-cancel-button]:appearance-none"
			/>
			<Button
				type="button"
				variant="ghost"
				size="icon-xs"
				aria-label={xName}
				title={xName}
				// over the field's end; with nothing in it, only a phone's open
				// field has it (to close)
				className={cn('absolute right-1', !clears && 'md:hidden')}
				onClick={() => {
					if (searching) onClear();
					else if (typed) {
						setDraft('');
						inputRef.current?.focus();
					} else onClose();
				}}
			>
				<LuX aria-hidden="true" className="size-4" />
			</Button>
		</form>
	);
}
