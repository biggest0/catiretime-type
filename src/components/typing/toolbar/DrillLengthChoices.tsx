import { useTranslation } from 'react-i18next';
import { type To, useNavigate } from 'react-router-dom';

import ToolbarChoice from '@/components/typing/toolbar/ToolbarChoice';
import { useLanguage } from '@/hooks/useLanguage';
import { IN_PAGE_NAVIGATION } from '@/utils/a11y/inPageNavigation';
import {
	DRILL_CHUNKS,
	DRILL_SECONDS,
	type DrillLength,
	type DrillTest,
	type SeededTest,
} from '@/utils/typing/typingQuery';

interface DrillLengthChoicesProps {
	/** The test shown, or `null` for the lesson as written. */
	test: SeededTest | null;
	/**
	 * The address of the lesson typed as a test (`null`: as written): where
	 * a pick goes.
	 */
	addressOf: (test: DrillTest | null) => To;
	/**
	 * Told what was picked (12.5h: the page remembers it, so Drills opens
	 * with it next time; owner, 2a, on a pick only).
	 */
	onChoose?: (length: DrillLength | null) => void;
}

/**
 * Whether two ways of typing a lesson are the same: as written, or a test
 * of as many chunks, or seconds.
 *
 * @param a - One, or `null` for as written.
 * @param b - The other.
 * @returns Whether they are.
 */
const sameLength = (a: DrillLength | null, b: DrillLength | null) =>
	a === null || b === null
		? a === b
		: a.type === 'chunks'
			? b.type === 'chunks' && a.count === b.count
			: b.type === 'time' && a.seconds === b.seconds;

/**
 * How a drill lesson is typed, in the typing toolbar (owner, 12.13: "Drills
 * can be 2 selection bars of chunks, seconds, where only 1 is selected at a
 * time"; 12.13c, in the place of 12.5f's dropdown in the text's line):
 * **Chunks** (10, 25, 50 or 100 random chunks of the lesson's keys,
 * `DRILL_CHUNKS`) and **Seconds** (15, 30, 60 or 120, `DRILL_SECONDS`),
 * each a `ToolbarChoice`, one chosen across the two: the group in use shows
 * its length ("Chunks 25"), the other its name alone ("Seconds"; no grey,
 * Claude's call, the owner leaving it). **The lesson as written is neither
 * on** (owner, 12.13c-2: "as written is not needed, we can combine it into
 * the 1-23 drills dropdown"): the lesson chosen is typed as written until a
 * length is picked, and **the length on, pressed again, turns it off**,
 * back to the lesson as written (a pressed button's own way; 12.13c's As
 * written box until then). Tests stay random (owner, of three: not the
 * lesson cut to the count, whose first chunks are its easiest, the same
 * every time).
 *
 * A pick goes to its test's address, its seed left for the page to pick
 * (`useChosenText`), as the page's own change (`IN_PAGE_NAVIGATION`: focus
 * stays, the page doesn't scroll), and the page is told, to remember it
 * (12.5h).
 *
 * @param props.test - The test shown.
 * @param props.addressOf - Each test's address.
 * @param props.onChoose - Told what was picked.
 * @returns The two boxes, side by side (the caller spaces them).
 */
export default function DrillLengthChoices({
	test,
	addressOf,
	onChoose,
}: DrillLengthChoicesProps) {
	const { t } = useTranslation();
	const navigate = useNavigate();
	const language = useLanguage();
	const number = new Intl.NumberFormat(language);
	const shown = test?.length ?? null;

	/**
	 * Goes to the lesson typed that way, or, for the length on, as written
	 * (pressed again, it turns off).
	 *
	 * @param length - The length picked.
	 */
	const pick = (length: DrillLength) => {
		const to = sameLength(length, shown) ? null : length;
		onChoose?.(to);
		navigate(addressOf(to === null ? null : { length: to, seed: null }), {
			state: IN_PAGE_NAVIGATION,
		});
	};

	return (
		<>
			<ToolbarChoice
				label={t('TYPING.CHUNKS')}
				options={DRILL_CHUNKS.map((count) => ({
					value: String(count),
					label: number.format(count),
				}))}
				value={shown?.type === 'chunks' ? String(shown.count) : null}
				onChoose={(value) => {
					const count = DRILL_CHUNKS.find((n) => String(n) === value);
					if (count !== undefined) pick({ type: 'chunks', count });
				}}
			/>
			<ToolbarChoice
				label={t('TYPING.SECONDS')}
				options={DRILL_SECONDS.map((seconds) => ({
					value: String(seconds),
					label: number.format(seconds),
				}))}
				value={shown?.type === 'time' ? String(shown.seconds) : null}
				onChoose={(value) => {
					const seconds = DRILL_SECONDS.find((n) => String(n) === value);
					if (seconds !== undefined) pick({ type: 'time', seconds });
				}}
			/>
		</>
	);
}
