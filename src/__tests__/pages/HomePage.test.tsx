import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import { APP_SETTING } from '@/constants/keys';
import { SAMPLE_TEXT } from '@/constants/sampleText';
import i18n from '@/i18n/config';
import en from '@/i18n/en/common.json';
import HomePage from '@/pages/HomePage';

/**
 * Renders the home page and gives its parts.
 *
 * @returns The typing field, the text drawn (every character, in order)
 *   and Testing Library's result.
 */
function renderHome() {
	const result = renderWithProviders(<HomePage />);
	const drawnText = () =>
		[...result.container.querySelectorAll('[data-index]')]
			.map((char) => char.textContent)
			.join('');
	// its name is in the page's language (HiddenInput.test.tsx checks it)
	const field = screen.getByRole('textbox');
	return { field, drawnText, ...result };
}

/**
 * Types through the field as a browser does: a `beforeinput` event.
 *
 * @param field - The typing field.
 * @param text - What the key types.
 */
function insert(field: HTMLElement, text: string) {
	fireEvent(
		field,
		new InputEvent('beforeinput', {
			inputType: 'insertText',
			data: text,
			bubbles: true,
			cancelable: true,
		})
	);
}

afterEach(async () => {
	await i18n.changeLanguage('en');
	// after the language reset, which saves 'en' again
	localStorage.clear();
});

describe('HomePage', () => {
	it('shows the English sample, with its typing field', () => {
		const { drawnText } = renderHome();

		for (const { text } of SAMPLE_TEXT.en) {
			expect(drawnText()).toContain(text);
		}
	});

	it('shows the French sample in French', async () => {
		await i18n.changeLanguage('fr');
		const { drawnText } = renderHome();

		for (const { text } of SAMPLE_TEXT.fr) {
			expect(drawnText()).toContain(text);
		}
	});

	it('starts a new run on the other text when the language changes', async () => {
		const { field, container, drawnText } = renderHome();
		const first = () => container.querySelector('[data-index="0"]');
		fireEvent(
			field,
			new InputEvent('beforeinput', {
				inputType: 'insertText',
				data: SAMPLE_TEXT.en[0].text[0],
				bubbles: true,
				cancelable: true,
			})
		);
		expect(first()).toHaveClass('text-typing-correct');

		await act(() => i18n.changeLanguage('fr'));

		expect(drawnText()).toContain(SAMPLE_TEXT.fr[0].text);
		expect(first()).toHaveClass('text-typing-pending');
	});

	it('keeps the run when the page is drawn again: the same text', () => {
		const { field, container, rerender } = renderHome();
		fireEvent(
			field,
			new InputEvent('beforeinput', {
				inputType: 'insertText',
				data: SAMPLE_TEXT.en[0].text[0],
				bubbles: true,
				cancelable: true,
			})
		);

		// as the app's layout does, on a navigation or a sign-in
		rerender(<HomePage />);

		expect(container.querySelector('[data-index="0"]')).toHaveClass(
			'text-typing-correct'
		);
	});

	it('types in strict mode when it is saved (plan 9.3f)', () => {
		localStorage.setItem(
			APP_SETTING,
			JSON.stringify({ typing: { errorMode: 'strict' } })
		);
		const { field, container } = renderHome();

		// strict: a wrong key holds the caret, the right one then corrects it
		insert(field, 'x');
		insert(field, SAMPLE_TEXT.en[0].text[0]);

		expect(container.querySelector('[data-index="0"]')).toHaveClass(
			'text-typing-corrected'
		);
	});

	it.each([
		['relaxed', 'text-typing-correct'],
		['exact', 'text-typing-incorrect'],
	] as const)(
		'types in the saved typography, %s: a plain apostrophe for a curly one (plan 9.3f)',
		(typography, state) => {
			localStorage.setItem(
				APP_SETTING,
				JSON.stringify({ typing: { typography } })
			);
			const { field, container } = renderHome();
			// the sample's first curly apostrophe ("baker’s"), found in the text
			const curly = () =>
				[...container.querySelectorAll('[data-index]')].find(
					(char) => char.textContent === '\u2019'
				)!;
			const index = Number(curly().getAttribute('data-index'));

			// lenient (the default): the caret moves on past the wrong keys
			insert(field, 'x'.repeat(index));
			insert(field, "'");

			expect(curly()).toHaveClass(state);
		}
	);

	it('starts a new run in strict mode when another tab saves it', () => {
		const { field, container } = renderHome();
		const first = () => container.querySelector('[data-index="0"]');
		insert(field, 'x');
		expect(first()).toHaveClass('text-typing-incorrect');

		localStorage.setItem(
			APP_SETTING,
			JSON.stringify({ typing: { errorMode: 'strict' } })
		);
		act(() => {
			window.dispatchEvent(new StorageEvent('storage', { key: APP_SETTING }));
		});
		expect(first()).toHaveClass('text-typing-pending');

		insert(field, 'x');
		insert(field, SAMPLE_TEXT.en[0].text[0]);
		expect(first()).toHaveClass('text-typing-corrected');
	});

	it('starts a new run with a setting chosen in its settings (plan 10b)', async () => {
		const user = userEvent.setup();
		const { field, container } = renderHome();
		const first = () => container.querySelector('[data-index="0"]');
		insert(field, 'x');
		expect(first()).toHaveClass('text-typing-incorrect');

		await user.click(screen.getByRole('button', { name: en.TYPING.SETTINGS }));
		await user.click(
			await screen.findByRole('radio', { name: en.TYPING.ERROR_STRICT })
		);
		await user.keyboard('{Escape}');

		// a new run, and a strict one: a wrong key holds the caret
		expect(first()).toHaveClass('text-typing-pending');
		insert(field, 'x');
		insert(field, SAMPLE_TEXT.en[0].text[0]);
		expect(first()).toHaveClass('text-typing-corrected');
	});

	it('draws the caret in the saved look (plan 10d)', () => {
		localStorage.setItem(
			APP_SETTING,
			JSON.stringify({ typing: { caretStyle: 'underline' } })
		);
		const { container } = renderHome();

		expect(container.querySelector('[data-caret]')).toHaveAttribute(
			'data-caret',
			'underline'
		);
	});

	it('keeps the run when a display setting changes: no new run (plan 10d)', () => {
		const { field, container } = renderHome();
		const first = () => container.querySelector('[data-index="0"]');
		insert(field, 'x');

		localStorage.setItem(
			APP_SETTING,
			JSON.stringify({ typing: { caretStyle: 'block', smoothCaret: false } })
		);
		act(() => {
			window.dispatchEvent(new StorageEvent('storage', { key: APP_SETTING }));
		});

		expect(first()).toHaveClass('text-typing-incorrect');
		expect(container.querySelector('[data-caret]')).toHaveAttribute(
			'data-caret',
			'block'
		);
	});

	it('shows the live accuracy when it is saved on (plan 10e)', () => {
		localStorage.setItem(
			APP_SETTING,
			JSON.stringify({ typing: { showLiveAccuracy: true, showLiveWpm: false } })
		);
		renderHome();

		expect(screen.getByText(en.TYPING.LIVE_ACCURACY)).toBeInTheDocument();
		expect(screen.queryByText(en.TYPING.LIVE_SPEED)).toBeNull();
	});

	it('draws the text with the saved lines and size, the run kept on a change (plan 10f)', () => {
		const { field, container } = renderHome();
		insert(field, 'x');
		const surface = () =>
			container.querySelector('[aria-hidden="true"].overflow-hidden');

		localStorage.setItem(
			APP_SETTING,
			JSON.stringify({ typing: { visibleLines: 5, fontSize: 'xl' } })
		);
		act(() => {
			window.dispatchEvent(new StorageEvent('storage', { key: APP_SETTING }));
		});

		expect(surface()).toHaveClass('h-[5lh]', 'text-3xl');
		expect(container.querySelector('[data-index="0"]')).toHaveClass(
			'text-typing-incorrect'
		);
	});

	it('draws the text in the saved font, the run kept on a change (plan 10g)', () => {
		const { field, container } = renderHome();
		insert(field, 'x');
		const surface = () =>
			container.querySelector('[aria-hidden="true"].overflow-hidden');

		localStorage.setItem(
			APP_SETTING,
			JSON.stringify({ typing: { font: 'plex-mono' } })
		);
		act(() => {
			window.dispatchEvent(new StorageEvent('storage', { key: APP_SETTING }));
		});

		expect(surface()).toHaveClass('font-plex-mono');
		// the wrong first key still shows: the same run
		expect(container.querySelector('[data-index="0"]')).toHaveClass(
			'text-typing-incorrect'
		);
	});

	it('names the page for screen readers only: the text is the page', () => {
		renderHome();

		expect(
			screen.getByRole('heading', { level: 1, name: en.SEO.HOME.TITLE })
		).toHaveClass('sr-only');
	});

	it('keeps the text in a 48rem column, centred in the screen from tablet width', () => {
		const { container } = renderHome();
		const section = container.querySelector('section');
		const column = screen.getByRole('textbox').closest('.max-w-3xl');

		expect(column).toHaveClass('mx-auto', 'w-full');
		expect(section).toHaveClass(
			'md:min-h-[calc(100svh-var(--header-clearance))]',
			'md:justify-center'
		);
	});

	it('puts the settings’ gear above the text, on the right (owner, 10a)', () => {
		const { field } = renderHome();

		const gear = screen.getByRole('button', { name: en.TYPING.SETTINGS });
		// before the text in the page's order: Shift+Tab from the field
		// reaches it, Tab still reaches Restart
		expect(
			gear.compareDocumentPosition(field) & Node.DOCUMENT_POSITION_FOLLOWING
		).toBeTruthy();
		expect(gear.parentElement).toHaveClass('justify-end');
	});

	it('closes the settings on Esc without starting the run again', async () => {
		const user = userEvent.setup();
		const { field, container } = renderHome();
		insert(field, SAMPLE_TEXT.en[0].text[0]);

		await user.click(screen.getByRole('button', { name: en.TYPING.SETTINGS }));
		expect(await screen.findByRole('dialog')).toBeInTheDocument();
		await user.keyboard('{Escape}');

		await waitFor(() =>
			expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
		);
		expect(container.querySelector('[data-index="0"]')).toHaveClass(
			'text-typing-correct'
		);
	});

	it('keeps a letter typed in the open settings out of the text', async () => {
		const user = userEvent.setup();
		const { field, container } = renderHome();

		await user.click(screen.getByRole('button', { name: en.TYPING.SETTINGS }));
		expect(await screen.findByRole('dialog')).toBeInTheDocument();
		await user.keyboard('a');

		expect(field).not.toHaveFocus();
		expect(container.querySelector('[data-index="0"]')).toHaveClass(
			'text-typing-pending'
		);
	});
});
