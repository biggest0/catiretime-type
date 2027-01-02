import { useTranslation } from 'react-i18next';
import { type To, useNavigate } from 'react-router-dom';

import ToolbarChoice from '@/components/typing/toolbar/ToolbarChoice';
import { useLanguage } from '@/hooks/useLanguage';
import { IN_PAGE_NAVIGATION } from '@/utils/a11y/inPageNavigation';
import {
	DRILL_CHUNKS,
	DRILL_SECONDS,
	type DrillChunks,
	type DrillSeconds,
	PRACTICE_WORDS,
} from '@/utils/typing/typingQuery';

/** What a test's count group counts: a drill's chunks, Practice's words. */
type Counted = 'chunks' | 'words';

/**
 * A test's length, as its toolbar picks it: so many seconds, or so many of
 * what it counts (the same four counts for both: 10, 25, 50, 100). A
 * drill's is `DrillLength` (chunks), Practice's `PracticeLength` (words).
 */
export type TestLength<Count extends Counted> =
	{ type: 'time'; seconds: DrillSeconds } | { type: Count; count: DrillChunks };

interface TestLengthChoicesProps<Count extends Counted> {
	/** What the count group counts: `'chunks'` or `'words'`. */
	count: Count;
	/**
	 * The test shown's length, or `null` for the text as it is (a lesson as
	 * written, a whole Practice text).
	 */
	length: TestLength<Count> | null;
	/** Where a pick goes: the text as a test of it, or `null`: as it is. */
	addressOf: (length: TestLength<Count> | null) => To;
	/**
	 * Told what was picked (12.5h: a drill's is remembered, so Drills opens
	 * with it next time; owner, 2a, on a pick only).
	 */
	onChoose?: (length: TestLength<Count> | null) => void;
}

/** Each count group's name and the counts it offers. */
const COUNT_GROUPS = {
	chunks: { label: 'TYPING.CHUNKS', counts: DRILL_CHUNKS },
	words: { label: 'TYPING.WORDS_CHOICE', counts: PRACTICE_WORDS },
} as const;

/**
 * Whether two lengths are the same: none (the text as it is), or as many
 * of the same, or seconds. Told apart by what they hold (`in`): a type that
 * is a type parameter doesn't narrow a union.
 *
 * @param a - One, or `null` for none.
 * @param b - The other.
 * @returns Whether they are.
 */
const sameLength = <Count extends Counted>(
	a: TestLength<Count> | null,
	b: TestLength<Count> | null
) =>
	a === null || b === null
		? a === b
		: 'seconds' in a
			? 'seconds' in b && a.seconds === b.seconds
			: 'count' in b && a.count === b.count;

/**
 * A test's length in the typing toolbar (owner, 12.13: "Drills can be 2
 * selection bars of chunks, seconds, where only 1 is selected at a time";
 * 12.13c, as `DrillLengthChoices`; Practice's too since 12.13e, owner: "for
 * practice type text we can also have timer and word count selectors"):
 * the count group (a drill's **Chunks**, Practice's **Words**: 10, 25, 50
 * or 100) and **Seconds** (15, 30, 60 or 120, `DRILL_SECONDS`), each a
 * `ToolbarChoice`, one chosen across the two: the group in use shows its
 * length ("Chunks 25"), the other its name alone (no grey, Claude's call).
 * **Neither on is the text as it is** (a lesson as written, 12.13c-2; a
 * whole Practice text), and **the length on, pressed again, turns it off**.
 *
 * A pick goes to its address (`addressOf`), as the page's own change
 * (`IN_PAGE_NAVIGATION`: focus stays, the page doesn't scroll), and the
 * page is told (`onChoose`).
 *
 * @param props.count - What the count group counts.
 * @param props.length - The test shown's length.
 * @param props.addressOf - Where each pick goes.
 * @param props.onChoose - Told what was picked.
 * @returns The two boxes, side by side (the caller spaces them).
 */
export default function TestLengthChoices<Count extends Counted>({
	count,
	length,
	addressOf,
	onChoose,
}: TestLengthChoicesProps<Count>) {
	const { t } = useTranslation();
	const navigate = useNavigate();
	const language = useLanguage();
	const number = new Intl.NumberFormat(language);
	const group = COUNT_GROUPS[count];

	/**
	 * Goes to the text as a test of that length, or, for the length on, as
	 * it is (pressed again, it turns off).
	 *
	 * @param picked - The length picked.
	 */
	const pick = (picked: TestLength<Count>) => {
		const to = sameLength(picked, length) ? null : picked;
		onChoose?.(to);
		navigate(addressOf(to), { state: IN_PAGE_NAVIGATION });
	};

	return (
		<>
			<ToolbarChoice
				label={t(group.label)}
				options={group.counts.map((n) => ({
					value: String(n),
					label: number.format(n),
				}))}
				value={
					length !== null && 'count' in length ? String(length.count) : null
				}
				onChoose={(value) => {
					const n = group.counts.find((each) => String(each) === value);
					if (n !== undefined) pick({ type: count, count: n });
				}}
			/>
			<ToolbarChoice
				label={t('TYPING.SECONDS')}
				options={DRILL_SECONDS.map((seconds) => ({
					value: String(seconds),
					label: number.format(seconds),
				}))}
				value={
					length !== null && 'seconds' in length ? String(length.seconds) : null
				}
				onChoose={(value) => {
					const seconds = DRILL_SECONDS.find((n) => String(n) === value);
					if (seconds !== undefined) pick({ type: 'time', seconds });
				}}
			/>
		</>
	);
}
