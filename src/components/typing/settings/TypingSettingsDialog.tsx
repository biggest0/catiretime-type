import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { LuSettings } from 'react-icons/lu';

import { Button } from '@/components/ui/Button';
import {
	Dialog,
	DialogContent,
	DialogHeader,
	DialogTitle,
	DialogTrigger,
} from '@/components/ui/Dialog';

interface KeysProps {
	/** The keys pressed together, by their names on the keyboard. */
	keys: readonly string[];
}

/**
 * Keys pressed together, each drawn as a key: `Alt + Backspace`. A key's
 * name never breaks inside its box (French "Retour arrière" did at 320 px).
 *
 * @param props - The keys' names.
 * @returns The keys, with a `+` between them.
 */
function Keys({ keys }: KeysProps) {
	return keys.map((key, index) => (
		<span key={key}>
			{index > 0 && ' + '}
			<kbd className="rounded-sm border border-border bg-muted px-1.5 py-0.5 text-xs whitespace-nowrap text-foreground">
				{key}
			</kbd>
		</span>
	));
}

/**
 * The typing settings (plan 10a): a gear above the text, on the right
 * (owner, 10a: the settings do another job than Restart, which stays alone
 * under the text; the text's filters and search join this row on its left
 * in Phase 11), opening a dialog. Its first part is the keyboard shortcuts;
 * the settings themselves join it from 10b.
 *
 * The gear has no visible word: its name is for screen readers, and the
 * same words are its tooltip, as for the theme button. While the dialog is
 * open, letters stay in it (`useTypeToFocus` leaves a dialog alone), and
 * Esc closes it without restarting the run (Esc restarts only from the
 * typing field); focus then goes back to the gear, and the next letter
 * typed goes to the text.
 *
 * @returns The gear and its dialog.
 */
export default function TypingSettingsDialog() {
	const { t } = useTranslation();
	const shortcutsId = useId();
	const name = t('TYPING.SETTINGS');
	const backspace = t('TYPING.KEY_BACKSPACE');

	return (
		<Dialog>
			<DialogTrigger
				aria-label={name}
				title={name}
				render={
					<Button
						variant="ghost"
						size="icon-sm"
						className="text-muted-foreground"
					/>
				}
			>
				<LuSettings aria-hidden="true" className="size-5" />
			</DialogTrigger>
			<DialogContent>
				<DialogHeader>
					<DialogTitle>{name}</DialogTitle>
				</DialogHeader>
				<section aria-labelledby={shortcutsId} className="px-6 pb-6">
					<h3
						id={shortcutsId}
						className="label-size label-case label-tracking font-semibold text-foreground"
					>
						{t('TYPING.SHORTCUTS')}
					</h3>
					{/* each shortcut: its keys, then what they do; on phones one
					    under the other, from sm in two columns (each pair's div
					    then gives way to the grid: `contents`) */}
					<dl className="mt-3 space-y-4 text-foreground-secondary sm:grid sm:grid-cols-[auto_1fr] sm:items-baseline sm:gap-x-6 sm:gap-y-3 sm:space-y-0">
						<div className="sm:contents">
							<dt>
								<Keys keys={[t('TYPING.KEY_ESC')]} />
							</dt>
							<dd className="mt-1 sm:mt-0">{t('TYPING.SHORTCUT_RESTART')}</dd>
						</div>
						<div className="sm:contents">
							<dt>
								<Keys keys={[t('TYPING.KEY_TAB')]} />{' '}
								{t('TYPING.SHORTCUT_THEN')}{' '}
								<Keys keys={[t('TYPING.KEY_ENTER')]} />
							</dt>
							<dd className="mt-1 sm:mt-0">
								{t('TYPING.SHORTCUT_RESTART_BUTTON')}
							</dd>
						</div>
						<div className="sm:contents">
							<dt>
								<Keys keys={[backspace]} />
							</dt>
							<dd className="mt-1 sm:mt-0">
								{t('TYPING.SHORTCUT_DELETE_CHARACTER')}
							</dd>
						</div>
						<div className="sm:contents">
							<dt>
								<Keys keys={[t('TYPING.KEY_ALT'), backspace]} />
								{/* a Mac's Alt key is called Option */}
								<span className="mt-2 block text-muted-foreground">
									<Keys keys={[t('TYPING.KEY_OPTION'), backspace]} />{' '}
									{t('TYPING.SHORTCUT_ON_MAC')}
								</span>
							</dt>
							<dd className="mt-1 sm:mt-0">
								{t('TYPING.SHORTCUT_DELETE_WORD')}
							</dd>
						</div>
					</dl>
				</section>
			</DialogContent>
		</Dialog>
	);
}
