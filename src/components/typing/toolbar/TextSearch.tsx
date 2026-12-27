import { type RefObject, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LuSearch, LuX } from 'react-icons/lu';

import { Button } from '@/components/ui/Button';
import { TYPING_QUERY } from '@/constants/routes';
import { cn } from '@/lib/utils';
import { cleanSearch, SEARCH_MAX_LENGTH } from '@/utils/typing/typingQuery';

interface TextSearchProps {
	/** The form's id (the phone's 🔍 button names it as what it opens). */
	id: string;
	/** Whether the kind shown is Practice or News: the field's name. */
	kind: 'practice' | 'article';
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
 * The search on the row above the text (plan 11g-3b): a field named for
 * the kind shown ("Search the news", "Search Practice texts"; its hint the
 * same words, as it has no room for a visible label), then its button
 * (Enter searches too), then ✕: "Clear the search" with one on, "Close the
 * search" on a phone with none. It holds 200 characters (the backend's,
 * `SEARCH_MAX_LENGTH`), and what's sent is `cleanSearch`ed; a `<form>`
 * with `role="search"`, so screen readers list it as the page's search.
 *
 * Always shown from tablet width (owner, 11g-3b: 1a); on a phone only once
 * opened or with a search on (2a: the row then holds it alone). The text
 * typed starts as the search on, and goes back to it when another comes
 * (adjusting state while rendering).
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
	const name = t(
		kind === 'practice' ? 'TYPING.SEARCH_PRACTICE' : 'TYPING.SEARCH_ARTICLE'
	);
	const searching = search !== null;

	return (
		<form
			id={id}
			role="search"
			onSubmit={(event) => {
				event.preventDefault();
				onSubmit(cleanSearch(draft));
			}}
			className={cn(
				'min-w-0 flex-1 items-center gap-1 md:flex',
				shownOnPhone ? 'flex' : 'max-md:hidden'
			)}
		>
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
				// the browser's own ✕ hidden: the form has its own
				className="h-9 min-w-0 flex-1 truncate rounded-lg bg-muted px-3 text-sm text-foreground placeholder:text-placeholder forced-colors:border [&::-webkit-search-cancel-button]:appearance-none"
			/>
			<Button
				type="submit"
				variant="ghost"
				size="icon-sm"
				aria-label={t('TYPING.SEARCH')}
				title={t('TYPING.SEARCH')}
			>
				<LuSearch aria-hidden="true" />
			</Button>
			<Button
				type="button"
				variant="ghost"
				size="icon-sm"
				aria-label={t(
					searching ? 'TYPING.SEARCH_CLEAR' : 'TYPING.SEARCH_CLOSE'
				)}
				title={t(searching ? 'TYPING.SEARCH_CLEAR' : 'TYPING.SEARCH_CLOSE')}
				// with none on, only a phone's open field has it
				className={searching ? undefined : 'md:hidden'}
				onClick={searching ? onClear : onClose}
			>
				<LuX aria-hidden="true" />
			</Button>
		</form>
	);
}
