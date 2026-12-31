import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import { useTypeToFocus } from '@/hooks/useTypeToFocus';

interface TestPageProps {
	focusField: () => void;
}

/**
 * A page with the hook and something of each kind to put focus on: a
 * heading, a link, a button, a text field, two dropdowns (one that passes
 * its letters to the text), a menu, a dropdown's open list, a dialog and
 * an editable area, and a list and a dialog on their way out.
 *
 * @param props - What the hook calls.
 * @returns The page.
 */
function TestPage({ focusField }: TestPageProps) {
	useTypeToFocus(focusField);

	return (
		<main>
			<h1 tabIndex={-1}>Page</h1>
			<a href="#somewhere">A link</a>
			<button type="button">A button</button>
			<input aria-label="Search" />
			<select aria-label="Font">
				<option>Tinos</option>
			</select>
			{/* the typing page's kind: base-ui's Select trigger, a button
			    (plan 11g-3a, 0.7.1) */}
			<button
				type="button"
				role="combobox"
				aria-label="Kind"
				data-letters-to-text=""
			>
				Practice
			</button>
			{/* a select-only combobox of any other kind */}
			<button type="button" role="combobox" aria-label="Sort">
				Newest
			</button>
			<div role="menu">
				<div role="menuitem" tabIndex={-1}>
					English
				</div>
			</div>
			{/* base-ui's Select, open: its list, focused while it's open */}
			<div role="listbox" aria-label="Lessons" tabIndex={-1}>
				<div role="option" aria-selected="true">
					1. Home row
				</div>
			</div>
			{/* base-ui marks a list closing after a choice so, on its popup */}
			<div data-ending-style="">
				<div role="listbox" aria-label="Closing list" tabIndex={-1}>
					<div role="option" aria-selected="true">
						7. E and I
					</div>
				</div>
			</div>
			<div role="dialog" aria-label="Menu">
				<button type="button">In the dialog</button>
			</div>
			{/* base-ui marks a dialog fading out after Esc so */}
			<div role="dialog" aria-label="Closing" data-ending-style="">
				<button type="button">In a closing dialog</button>
			</div>
			<div contentEditable aria-label="Notes" role="textbox" tabIndex={0} />
		</main>
	);
}

/**
 * Renders the test page with a fresh spy.
 *
 * @returns The spy and Testing Library's result.
 */
function renderPage() {
	const focusField = vi.fn<() => void>();
	const result = renderWithProviders(<TestPage focusField={focusField} />);
	return { focusField, ...result };
}

describe('useTypeToFocus', () => {
	it('puts focus in the field when a letter is typed with nothing focused', () => {
		const { focusField } = renderPage();

		fireEvent.keyDown(document.body, { key: 'a' });

		expect(focusField).toHaveBeenCalledOnce();
	});

	it.each([
		[
			'the heading (where a navigation puts focus)',
			() => screen.getByRole('heading'),
		],
		['a link', () => screen.getByRole('link')],
		['a button', () => screen.getByRole('button', { name: 'A button' })],
		[
			'a dropdown marked to pass them on (the kind, plan 11g-3a)',
			() => screen.getByRole('combobox', { name: 'Kind' }),
		],
	])('does the same when focus is on %s, which uses no letters', (_, get) => {
		const { focusField } = renderPage();
		const element = get();
		element.focus();

		fireEvent.keyDown(element, { key: 'a' });

		expect(focusField).toHaveBeenCalledOnce();
	});

	it.each([
		['a text field', () => screen.getByRole('textbox', { name: 'Search' })],
		[
			'a dropdown (it jumps to an option by its letter)',
			() => screen.getByRole('combobox', { name: 'Font' }),
		],
		[
			"a combobox that isn't marked (it picks an option by its letter)",
			() => screen.getByRole('combobox', { name: 'Sort' }),
		],
		[
			'a menu (it jumps to an item by its letter)',
			() => screen.getByRole('menuitem'),
		],
		[
			"a dropdown's open list (it jumps to an option by its letter)",
			() => screen.getByRole('listbox', { name: 'Lessons' }),
		],
		['a dialog', () => screen.getByRole('button', { name: 'In the dialog' })],
		['an editable area', () => screen.getByRole('textbox', { name: 'Notes' })],
	])('leaves the letter to %s', (_, get) => {
		const { focusField } = renderPage();
		const element = get();
		element.focus();

		fireEvent.keyDown(element, { key: 'a' });

		expect(focusField).not.toHaveBeenCalled();
	});

	it.each([
		['Tab, which moves focus', { key: 'Tab' }],
		['a space, which presses a button or scrolls', { key: ' ' }],
		['Enter, which presses a button or follows a link', { key: 'Enter' }],
		['an arrow, which scrolls the page', { key: 'ArrowDown' }],
		['a Ctrl shortcut', { key: 'f', ctrlKey: true }],
		['a Cmd shortcut', { key: 'f', metaKey: true }],
	])('ignores %s', (_, key) => {
		const { focusField } = renderPage();

		fireEvent.keyDown(document.body, key);

		expect(focusField).not.toHaveBeenCalled();
	});

	it('sends a letter typed in a dialog on its way out to the field (plan 10b)', () => {
		const { focusField } = renderPage();
		const button = screen.getByRole('button', { name: 'In a closing dialog' });
		button.focus();

		// Esc, then a key at once: focus is still in the fading dialog, and
		// that key was lost (measured in all three browsers)
		fireEvent.keyDown(button, { key: 'a' });

		expect(focusField).toHaveBeenCalledOnce();
	});

	it("sends a letter typed on a dropdown's list on its way out to the field (plan 12.5e)", () => {
		const { focusField } = renderPage();
		const list = screen.getByRole('listbox', { name: 'Closing list' });
		list.focus();

		// a lesson chosen, then a key at once: focus is still on the closing
		// list, and that key was lost (measured in all three browsers)
		fireEvent.keyDown(list, { key: 'a' });

		expect(focusField).toHaveBeenCalledOnce();
	});

	it('stops listening once the page is gone', () => {
		const { focusField, unmount } = renderPage();
		unmount();

		fireEvent.keyDown(document.body, { key: 'a' });

		expect(focusField).not.toHaveBeenCalled();
	});
});
