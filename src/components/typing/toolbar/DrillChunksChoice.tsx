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
import { IN_PAGE_NAVIGATION } from '@/utils/a11y/inPageNavigation';
import {
	DRILL_CHUNKS,
	DRILL_SECONDS,
	type DrillLength,
	type DrillTest,
	type SeededTest,
} from '@/utils/typing/typingQuery';

interface DrillChunksChoiceProps {
	/** The test shown, or `null` for the lesson as written. */
	test: SeededTest | null;
	/**
	 * The address of the lesson typed as a test (`null`: as written): where
	 * choosing one goes.
	 */
	addressOf: (test: DrillTest | null) => To;
	/**
	 * Told what was chosen (plan 12.5h: the page remembers it, so Drills
	 * opens with it next time; owner, 2a, on a choice only).
	 */
	onChoose?: (length: DrillLength | null) => void;
}

/**
 * The value an option stands for: the lesson as written, so many chunks,
 * or so many seconds.
 *
 * @param length - The test's length, or `null` for the lesson as written.
 * @returns E.g. `'written'`, `'chunks-25'`, `'time-30'`.
 */
const optionValue = (length: DrillLength | null) => {
	if (length === null) return 'written';
	return length.type === 'chunks'
		? `chunks-${length.count}`
		: `time-${length.seconds}`;
};

/**
 * How a drill lesson is typed (plan 12.5f; owner: 1a), in the text's line at
 * the top of the page, before what Drills is: a dropdown named "Chunks"
 * (12.5f-fix; owner: the chunks are "a random mesh of chars"), the lesson as
 * written, a random test of its keys, 10, 25, 50 or 100 chunks
 * (`DRILL_CHUNKS`), or a timed one, 15, 30, 60 or 120 seconds of them
 * (`DRILL_SECONDS`, 12.5g; the address's only lengths: 12.4c, 2a), each
 * with what it is under its name.
 *
 * Choosing one goes to its address, its seed left for the page to pick
 * (`useChosenText`), as the page's own change (`IN_PAGE_NAVIGATION`): focus
 * stays on the dropdown, as on the kind's and the lesson's, and a letter
 * or digit typed on it goes to the text (`data-letters-to-text`: each
 * length starts with its number).
 *
 * The page is told what was chosen (`onChoose`), and remembers it: Drills
 * then opens with it (12.5h).
 *
 * @param props.test - The test shown.
 * @param props.addressOf - Each test's address.
 * @param props.onChoose - Told what was chosen.
 * @returns The test's dropdown.
 */
export default function DrillChunksChoice({
	test,
	addressOf,
	onChoose,
}: DrillChunksChoiceProps) {
	const { t } = useTranslation();
	const navigate = useNavigate();
	const options: {
		length: DrillLength | null;
		label: string;
		description: string;
	}[] = [
		{
			length: null,
			label: t('TYPING.CHUNKS_AS_WRITTEN'),
			description: t('TYPING.CHUNKS_AS_WRITTEN_HINT'),
		},
		...DRILL_CHUNKS.map((count) => ({
			length: { type: 'chunks' as const, count },
			label: t('TYPING.CHUNKS_RANDOM', { count }),
			description: t('TYPING.CHUNKS_RANDOM_HINT'),
		})),
		...DRILL_SECONDS.map((seconds) => ({
			length: { type: 'time' as const, seconds },
			label: t('TYPING.CHUNKS_SECONDS', { count: seconds }),
			description: t('TYPING.CHUNKS_SECONDS_HINT'),
		})),
	];
	const shown = optionValue(test?.length ?? null);

	return (
		<Select
			items={options.map(({ length, label }) => ({
				value: optionValue(length),
				label,
			}))}
			value={shown}
			// the test picked, found in the list: its seed to pick
			onValueChange={(value) => {
				const picked = options.find(
					(option) => optionValue(option.length) === value
				);
				if (!picked) return;
				onChoose?.(picked.length);
				navigate(
					addressOf(
						picked.length === null
							? null
							: { length: picked.length, seed: null }
					),
					{ state: IN_PAGE_NAVIGATION }
				);
			}}
		>
			<SelectTrigger
				aria-label={t('TYPING.CHUNKS')}
				data-letters-to-text=""
				className="shrink-0"
				// a letter or digit goes to the text, not to choosing a test by it
				onKeyDown={(event) => {
					if (typesCharacter(event)) event.preventBaseUIHandler();
				}}
			>
				<SelectValue />
			</SelectTrigger>
			<SelectContent>
				{options.map(({ length, label, description }) => (
					<SelectItem
						key={optionValue(length)}
						value={optionValue(length)}
						description={description}
					>
						{label}
					</SelectItem>
				))}
			</SelectContent>
		</Select>
	);
}
