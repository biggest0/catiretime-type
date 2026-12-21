import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import { MAIN_CONTENT_ID } from '@/utils/a11y/pageFocus';

/**
 * Whether a key types a character: one character (named keys such as
 * `ArrowDown` or `Tab` are words), not a space, without Ctrl or Cmd. A
 * space and the arrows scroll a page that has nothing focused, and Ctrl
 * or Cmd make a browser shortcut.
 *
 * @param event - The key.
 * @returns `true` for a key that types a character.
 */
function typesCharacter(event: KeyboardEvent): boolean {
	return (
		event.key.length === 1 &&
		event.key !== ' ' &&
		!event.ctrlKey &&
		!event.metaKey
	);
}

/**
 * Whether no control has focus: it's on the page itself, or where
 * `focusPageStart()` puts it after a navigation (`<main>` or its heading).
 * A focused link, button or menu keeps its keys.
 *
 * @returns `true` when focus is on nothing a key would act on.
 */
function isFocusOnNothing(): boolean {
	const focused = document.activeElement;
	if (focused === null || focused === document.body) return true;
	const main = document.getElementById(MAIN_CONTENT_ID);
	return focused === main || focused === main?.querySelector('h1');
}

interface FocusOverlayProps {
	/** Puts focus in the typing field. */
	onFocusRequest: () => void;
}

/**
 * Covers the text while the typing field doesn't have focus (plan 9.3c),
 * frosted like the header (owner, 9.3c), and says how to start: a click
 * (the surface's own) or a typed character, which brings focus back while
 * no control has it (owner, 9.3c: 1a). The browser then types that same
 * key in the field (measured in all three).
 *
 * Hidden from screen readers: in their reading mode a typed key never
 * reaches the page; they reach the field with Tab, by its name.
 *
 * @param props - What to call to put focus in the field.
 * @returns The overlay.
 */
export default function FocusOverlay({ onFocusRequest }: FocusOverlayProps) {
	const { t } = useTranslation();

	// listening only while shown: the field has focus otherwise
	useEffect(() => {
		/** @param event - Any key, anywhere on the page. */
		const onKeyDown = (event: KeyboardEvent) => {
			if (typesCharacter(event) && isFocusOnNothing()) onFocusRequest();
		};
		document.addEventListener('keydown', onKeyDown);
		return () => document.removeEventListener('keydown', onKeyDown);
	}, [onFocusRequest]);

	return (
		<div
			aria-hidden="true"
			// opaque where blur isn't supported: the text behind would show
			// through the message (the header does the same)
			className="absolute inset-0 flex items-center justify-center bg-background supports-backdrop-filter:bg-background-glass supports-backdrop-filter:backdrop-blur-sm"
		>
			<p className="px-4 text-center text-foreground">
				{t('TYPING.FOCUS_HINT')}
			</p>
		</div>
	);
}
