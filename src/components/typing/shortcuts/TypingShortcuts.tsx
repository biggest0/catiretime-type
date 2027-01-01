import { useId } from 'react';
import { useTranslation } from 'react-i18next';

import { Keys } from '@/components/typing/shortcuts/Keys';

/**
 * The typing page's keyboard shortcuts (owner, 12.11: "in the space between
 * the restart and new text buttons and the footer"): a quiet line at the
 * bottom of the room under the run, centred, 48 px between shortcuts (owner:
 * "lets space them apart a bit more ... How about we centre them instead"),
 * each shortcut's keys then what they do, wrapping between shortcuts where
 * the line is too short. Three: Esc, Backspace, and Alt or Option (a Mac's
 * name for it) with Backspace ("that way its only 3 and just as
 * informative"). From md only: a phone's own keyboard has no Esc. The
 * page's, not the run's, so it stays while a text loads and after the
 * finish.
 *
 * @returns The shortcuts, a region named for screen readers.
 */
export default function TypingShortcuts() {
	const { t } = useTranslation();
	const headingId = useId();
	const backspace = t('TYPING.KEY_BACKSPACE');
	const shortcuts = [
		{
			keys: <Keys keys={[t('TYPING.KEY_ESC')]} />,
			does: t('TYPING.SHORTCUT_RESTART_TEXT'),
		},
		{
			keys: <Keys keys={[backspace]} />,
			does: t('TYPING.SHORTCUT_DELETE_CHARACTER'),
		},
		{
			// Alt, or Option on a Mac, then Backspace: "Alt / Option + Backspace"
			keys: (
				<>
					<Keys keys={[t('TYPING.KEY_ALT')]} />
					{' / '}
					<Keys keys={[t('TYPING.KEY_OPTION'), backspace]} />
				</>
			),
			does: t('TYPING.SHORTCUT_DELETE_WORD'),
		},
	];

	return (
		// 16 px at least under the run: the page still fits a 1280 × 720
		// window (its least height)
		<section aria-labelledby={headingId} className="mt-4 hidden md:block">
			<h2 id={headingId} className="sr-only">
				{t('TYPING.SHORTCUTS')}
			</h2>
			<dl className="flex flex-wrap justify-center gap-x-12 gap-y-2 text-sm text-muted-foreground">
				{shortcuts.map(({ keys, does }) => (
					<div key={does} className="flex items-baseline gap-2">
						<dt>{keys}</dt>
						<dd>{does}</dd>
					</div>
				))}
			</dl>
		</section>
	);
}
