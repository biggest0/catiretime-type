import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { LuChevronDown, LuShuffle } from 'react-icons/lu';
import { Link, type To, useNavigate } from 'react-router-dom';

import TypingSettingsDialog from '@/components/typing/settings/TypingSettingsDialog';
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
	/** Each kind's address: where choosing it, or New Text, goes. */
	addressOf: (kind: ShownKind) => To;
}

/**
 * The row above the text (plan D21, 11g-3a): the kind of text on the left,
 * a dropdown (owner, 11g-3: 1a, as more kinds join in Phase 12: Practice
 * and News so far, 11g: 1b), and on the right New Text then the settings'
 * gear (`TypingSettingsDialog`; owner, 10a). Under it, what the kind is, in
 * a line (owner, 11g: "default type practice text or something like
 * that"), which is also the dropdown's description for screen readers.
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
 * The row stays one line on a phone (owner, 11g-3: 2b): there, New Text
 * shows its icon alone, its name kept for screen readers.
 *
 * @param props.kind - The kind of the text shown.
 * @param props.addressOf - Each kind's address.
 * @returns The row and its description.
 */
export default function TextChoices({ kind, addressOf }: TextChoicesProps) {
	const { t } = useTranslation();
	const navigate = useNavigate();
	const id = useId();
	const selectId = `${id}-kind`;
	const descriptionId = `${id}-description`;
	const shown = KINDS.find((option) => option.value === kind) ?? KINDS[0];

	return (
		<div className="mb-2">
			<div className="flex items-center gap-2">
				<div className="relative">
					<label htmlFor={selectId} className="sr-only">
						{t('TYPING.KIND')}
					</label>
					<select
						id={selectId}
						aria-describedby={descriptionId}
						data-letters-to-text=""
						value={shown.value}
						// the kind picked, found in the list: its value has the kinds'
						// own type, with no cast
						onChange={(event) => {
							const picked = KINDS.find(
								(option) => option.value === event.target.value
							);
							if (picked) {
								navigate(addressOf(picked.value), {
									state: IN_PAGE_NAVIGATION,
								});
							}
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
				<div className="ml-auto flex items-center gap-2">
					<Link
						to={addressOf(shown.value)}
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
