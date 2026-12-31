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
	type DrillTest,
	type SeededTest,
} from '@/utils/typing/typingQuery';

/** The lesson as written: no test. */
const WRITTEN = 'written';

interface DrillChunksChoiceProps {
	/** The test shown, or `null` for the lesson as written. */
	test: SeededTest | null;
	/**
	 * The address of the lesson typed as a test (`null`: as written): where
	 * choosing one goes.
	 */
	addressOf: (test: DrillTest | null) => To;
}

/**
 * The value an option stands for: the lesson as written, or so many chunks.
 *
 * @param count - The chunks, or `null` for the lesson as written.
 * @returns E.g. `'written'`, `'25'`.
 */
const optionValue = (count: number | null) =>
	count === null ? WRITTEN : String(count);

/**
 * How a drill lesson is typed (plan 12.5f; owner: 1a), in the text's line at
 * the top of the page, before what Drills is: a dropdown named "Test", the
 * lesson as written or a random test of its keys, 10, 25, 50 or 100 chunks
 * (`DRILL_CHUNKS`, the address's only lengths: 12.4c, 2a), each with what it
 * is under its name. 12.5g adds the timed tests to the same list; a timed
 * test in the address shows as written until then, as it's typed.
 *
 * Choosing one goes to its address, its seed left for the page to pick
 * (`useChosenText`), as the page's own change (`IN_PAGE_NAVIGATION`): focus
 * stays on the dropdown, as on the kind's and the lesson's, and a letter
 * or digit typed on it goes to the text (`data-letters-to-text`: each count
 * starts with its number).
 *
 * @param props.test - The test shown.
 * @param props.addressOf - Each test's address.
 * @returns The test's dropdown.
 */
export default function DrillChunksChoice({
	test,
	addressOf,
}: DrillChunksChoiceProps) {
	const { t } = useTranslation();
	const navigate = useNavigate();
	const options = [
		{
			value: optionValue(null),
			count: null,
			label: t('TYPING.CHUNKS_AS_WRITTEN'),
			description: t('TYPING.CHUNKS_AS_WRITTEN_HINT'),
		},
		...DRILL_CHUNKS.map((count) => ({
			value: optionValue(count),
			count,
			label: t('TYPING.CHUNKS_RANDOM', { count }),
			description: t('TYPING.CHUNKS_RANDOM_HINT'),
		})),
	];
	// a timed test (12.5g) is typed as written for now: shown so
	const shown = optionValue(
		test?.length.type === 'chunks' ? test.length.count : null
	);

	return (
		<Select
			items={options.map(({ value, label }) => ({ value, label }))}
			value={shown}
			// the test picked, found in the list: its seed to pick
			onValueChange={(value) => {
				const picked = options.find((option) => option.value === value);
				if (!picked) return;
				navigate(
					addressOf(
						picked.count === null
							? null
							: { length: { type: 'chunks', count: picked.count }, seed: null }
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
				{options.map(({ value, label, description }) => (
					<SelectItem key={value} value={value} description={description}>
						{label}
					</SelectItem>
				))}
			</SelectContent>
		</Select>
	);
}
