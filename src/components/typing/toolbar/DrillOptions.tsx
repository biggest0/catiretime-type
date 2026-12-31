import { useTranslation } from 'react-i18next';
import { type To, useNavigate } from 'react-router-dom';

import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from '@/components/ui/Select';
import { typesCharacter } from '@/hooks/useTypeToFocus';
import type { DrillLesson } from '@/types/drillTypes';
import { IN_PAGE_NAVIGATION } from '@/utils/a11y/inPageNavigation';

interface DrillOptionsProps {
	/** The lessons, in order (`useDrillLessons`): none while on their way. */
	lessons: readonly DrillLesson[];
	/** The lesson shown (its id), or `null`. */
	lesson: string | null;
	/** Each lesson's address: where choosing it goes. */
	addressOf: (id: string) => To;
}

/**
 * A drill's own choices, in the row of choices, in the search's place: a
 * drill has no search (plan 12.5e; owner: 1a). So far the lesson: a
 * dropdown named "Lesson", each lesson by its number in the list and its
 * title ("7. E and I"; the backend's numbered on from 21), the one shown in
 * the trigger, cut with "…" where a phone hasn't the room, whole in the
 * list. Its random test's choices join in 12.5f and 12.5g.
 *
 * Choosing a lesson goes to its address, as choosing a kind does: a new
 * history entry (Back returns), the page's own change
 * (`IN_PAGE_NAVIGATION`), so focus stays on the dropdown and the page
 * doesn't scroll. A letter typed on it goes to the text
 * (`data-letters-to-text`), as on the kind's: base-ui's closed trigger
 * would choose a lesson by it.
 *
 * A lesson not in the list (a backend one, its list on its way or failed)
 * shows the dropdown's name, "Lesson"; with none listed (the twenty's file
 * on its way) it can't be opened.
 *
 * @param props.lessons - The lessons, in order.
 * @param props.lesson - The lesson shown.
 * @param props.addressOf - Each lesson's address.
 * @returns The lesson's dropdown.
 */
export default function DrillOptions({
	lessons,
	lesson,
	addressOf,
}: DrillOptionsProps) {
	const { t } = useTranslation();
	const navigate = useNavigate();
	const items = lessons.map(({ id, title }, index) => ({
		value: id,
		label: t('TYPING.LESSON_NAME', { number: index + 1, title }),
	}));
	const shown = items.some(({ value }) => value === lesson) ? lesson : null;

	return (
		<Select
			items={items}
			value={shown}
			disabled={items.length === 0}
			// the lesson picked, found in the list
			onValueChange={(value) => {
				const picked = lessons.find(({ id }) => id === value);
				if (picked) {
					navigate(addressOf(picked.id), { state: IN_PAGE_NAVIGATION });
				}
			}}
		>
			<SelectTrigger
				aria-label={t('TYPING.LESSON')}
				data-letters-to-text=""
				// shrinks with the row on a phone: its text cut, the chevron kept
				className="max-w-full min-w-0"
				// a letter goes to the text, not to choosing a lesson by it
				onKeyDown={(event) => {
					if (typesCharacter(event)) event.preventBaseUIHandler();
				}}
			>
				<SelectValue
					className="min-w-0 truncate"
					placeholder={t('TYPING.LESSON')}
				/>
			</SelectTrigger>
			<SelectContent>
				{items.map(({ value, label }) => (
					<SelectItem key={value} value={value}>
						{label}
					</SelectItem>
				))}
			</SelectContent>
		</Select>
	);
}
