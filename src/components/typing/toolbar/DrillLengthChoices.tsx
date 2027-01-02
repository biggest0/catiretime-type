import { useTranslation } from 'react-i18next';
import { type To, useNavigate } from 'react-router-dom';

import ToolbarChoice from '@/components/typing/toolbar/ToolbarChoice';
import { TOOLBAR_CLASSES } from '@/components/typing/toolbar/toolbarClasses';
import { useLanguage } from '@/hooks/useLanguage';
import { cn } from '@/lib/utils';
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
 * time"; "An As written button first"; 12.13c, in the place of 12.5f's
 * dropdown in the text's line): **As written**, a box of one button,
 * pressed while the lesson is typed as written; **Chunks** (10, 25, 50 or
 * 100 random chunks, `DRILL_CHUNKS`) and **Seconds** (15, 30, 60 or 120,
 * `DRILL_SECONDS`), each a `ToolbarChoice`. One is chosen across the three:
 * the group in use shows its length ("Chunks 25"), the other its name alone
 * ("Seconds"). No grey for the group not in use (Claude's call, the owner
 * leaving it: its name alone tells it apart, and one text colour stays,
 * 12.13a-2).
 *
 * A pick goes to its test's address, its seed left for the page to pick
 * (`useChosenText`), as the page's own change (`IN_PAGE_NAVIGATION`: focus
 * stays, the page doesn't scroll), and the page is told, to remember it
 * (12.5h); the one already chosen does nothing.
 *
 * @param props.test - The test shown.
 * @param props.addressOf - Each test's address.
 * @param props.onChoose - Told what was picked.
 * @returns The three boxes, side by side (the caller spaces them).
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
	 * Goes to the lesson typed that way, unless it's typed that way already.
	 *
	 * @param length - The way picked, or `null` for as written.
	 */
	const pick = (length: DrillLength | null) => {
		if (sameLength(length, shown)) return;
		onChoose?.(length);
		navigate(addressOf(length === null ? null : { length, seed: null }), {
			state: IN_PAGE_NAVIGATION,
		});
	};

	return (
		<>
			{/* As written: the toolbar's box, one button in it */}
			<div className={cn(TOOLBAR_CLASSES.box, 'font-medium')}>
				<button
					type="button"
					aria-pressed={shown === null}
					onClick={() => pick(null)}
					className={cn(
						TOOLBAR_CLASSES.option,
						shown === null ? TOOLBAR_CLASSES.chosen : TOOLBAR_CLASSES.notChosen
					)}
				>
					{t('TYPING.CHUNKS_AS_WRITTEN')}
				</button>
			</div>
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
