import { useTranslation } from 'react-i18next';
import { LuRotateCcw } from 'react-icons/lu';

import { Button } from '@/components/ui/Button';

interface TypingToolbarProps {
	/** Starts the run again: the same text, from its first character. */
	onRestart: () => void;
}

/**
 * The run's controls (plan 9.3h): so far Restart, which Esc also does. Under
 * the text and its length, centred, with room above it so it's easy to
 * spot and not taken for part of the text (owner, 9.3h); an outline button,
 * whose border shows it's a control. After the field in the page's order:
 * Tab from the field lands on it, then Enter restarts (plan 9.1b). Alone
 * here: the settings are a gear above the text (owner, 10a), and no
 * setting gets its own button on the page (owner, 10h).
 *
 * @param props - What Restart calls.
 * @returns The controls.
 */
export default function TypingToolbar({ onRestart }: TypingToolbarProps) {
	const { t } = useTranslation();

	return (
		<div className="mt-10 flex justify-center">
			<Button type="button" variant="outline" size="sm" onClick={onRestart}>
				<LuRotateCcw aria-hidden="true" data-icon="inline-start" />
				{t('TYPING.RESTART')}
			</Button>
		</div>
	);
}
