import { useTranslation } from 'react-i18next';
import { LuArrowRight, LuRotateCcw } from 'react-icons/lu';
import { Link, type To } from 'react-router-dom';

import { Button } from '@/components/ui/Button';
import { buttonVariants } from '@/components/ui/buttonVariants';

/**
 * What Next does (plan 11e): go to an address (an article's next
 * paragraphs, or the backup texts at `/`), drawn as a link, or change the
 * text on the page (the other backup text, which has no address of its
 * own: owner, 11e: 4a), drawn as a button.
 */
export type NextAction = { to: To } | { onSelect: () => void };

interface TypingToolbarProps {
	/** Starts the run again: the same text, from its first character. */
	onRestart: () => void;
	/** What Next does; no Next without it (before the finish). */
	next?: NextAction;
}

/**
 * The run's controls (plan 9.3h, 11e): Restart, which Esc also does, and,
 * once the run is finished, Next beside it (owner, 11e: 2a). Under the text
 * and its length, centred, with room above it so it's easy to spot and not
 * taken for part of the text (owner, 9.3h); outline buttons, whose border
 * shows they're controls. After the field in the page's order: Tab from
 * the field lands on Restart, then Next (plan 9.1b). Next is a link when it
 * goes to an address (Back then returns), so it's announced as one and can
 * open in a tab; a button when it only changes the text here. The two wrap
 * onto two lines where they don't fit side by side. The settings are a gear
 * above the text (owner, 10a), and no setting gets its own button on the
 * page (owner, 10h).
 *
 * @param props - What Restart calls, and what Next does.
 * @returns The controls.
 */
export default function TypingToolbar({ onRestart, next }: TypingToolbarProps) {
	const { t } = useTranslation();
	const nextLabel = (
		<>
			{t('TYPING.NEXT')}
			<LuArrowRight aria-hidden="true" data-icon="inline-end" />
		</>
	);

	return (
		<div className="mt-10 flex flex-wrap justify-center gap-3">
			<Button type="button" variant="outline" size="sm" onClick={onRestart}>
				<LuRotateCcw aria-hidden="true" data-icon="inline-start" />
				{t('TYPING.RESTART')}
			</Button>
			{next &&
				('to' in next ? (
					<Link
						to={next.to}
						className={buttonVariants({ variant: 'outline', size: 'sm' })}
					>
						{nextLabel}
					</Link>
				) : (
					<Button
						type="button"
						variant="outline"
						size="sm"
						onClick={next.onSelect}
					>
						{nextLabel}
					</Button>
				))}
		</div>
	);
}
