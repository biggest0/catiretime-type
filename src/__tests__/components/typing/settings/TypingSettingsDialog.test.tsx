import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import { APP_SETTING } from '@/constants/keys';
import { STYLE_FONT_NAME, TYPING_FONT_NAME } from '@/constants/typingFonts';
import TypingSettingsDialog from '@/components/typing/settings/TypingSettingsDialog';
import i18n from '@/i18n/config';
import en from '@/i18n/en/common.json';
import fr from '@/i18n/fr/common.json';

/**
 * Renders the settings' gear and gives it.
 *
 * @returns The gear button.
 */
function renderSettings() {
	renderWithProviders(<TypingSettingsDialog />);
	return screen.getByRole('button', { name: en.TYPING.SETTINGS });
}

/**
 * The keys shown in the open dialog, in order.
 *
 * @returns Each key's text.
 */
function keysShown() {
	return (
		[...screen.getByRole('dialog').querySelectorAll('kbd')]
			// the shortcuts are under Advanced settings, hidden until opened
			.filter((key) => !key.closest('[hidden]'))
			.map((key) => key.textContent)
	);
}

/**
 * Opens the advanced settings in the open dialog (12.10): every row but
 * the general three, and the shortcuts.
 *
 * @param language - The page's language, which names the button.
 */
async function openAdvanced(language: typeof en = en) {
	await userEvent.click(
		screen.getByRole('button', { name: language.TYPING.SETTINGS_ADVANCED })
	);
}

afterEach(async () => {
	vi.restoreAllMocks();
	await i18n.changeLanguage('en');
	// after the language reset, which saves 'en' again
	localStorage.clear();
});

describe('TypingSettingsDialog', () => {
	it('is a gear named for screen readers, the name also its tooltip', () => {
		const gear = renderSettings();

		// its own label: a title alone also names it, but not every screen
		// reader reads a title as the name
		expect(gear).toHaveAttribute('aria-label', en.TYPING.SETTINGS);
		expect(gear).toHaveAttribute('title', en.TYPING.SETTINGS);
		// the name says it: the icon is hidden
		expect(gear.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
	});

	it('opens the settings, named by their title, with the keyboard shortcuts', async () => {
		await userEvent.click(renderSettings());
		await openAdvanced();

		const dialog = screen.getByRole('dialog', { name: en.TYPING.SETTINGS });
		expect(
			within(dialog).getByRole('heading', {
				name: en.TYPING.SHORTCUTS,
				level: 3,
			})
		).toBeInTheDocument();
		// Esc, Backspace and the word's; no Tab then Enter (owner, 12.9: "we
		// don't need tab then enter as a shortcut")
		for (const action of [
			en.TYPING.SHORTCUT_RESTART,
			en.TYPING.SHORTCUT_DELETE_CHARACTER,
			en.TYPING.SHORTCUT_DELETE_WORD,
		]) {
			expect(within(dialog).getByText(action)).toBeInTheDocument();
		}
		expect(keysShown()).toEqual([
			en.TYPING.KEY_ESC,
			en.TYPING.KEY_BACKSPACE,
			en.TYPING.KEY_ALT,
			en.TYPING.KEY_BACKSPACE,
			en.TYPING.KEY_OPTION,
			en.TYPING.KEY_BACKSPACE,
		]);
	});

	it('puts each description beside its keys where the panel has room, under them where it has not (owner, 10g)', async () => {
		await userEvent.click(renderSettings());
		await openAdvanced();

		const shortcuts = screen
			.getByRole('heading', { name: en.TYPING.SHORTCUTS })
			.closest('section')!;
		const list = shortcuts.querySelector('dl')!;
		// the panel's width decides, not the screen's: a container query
		expect(shortcuts).toHaveClass('@container');
		expect(list).toHaveClass('@2xs:grid', '@2xs:grid-cols-[auto_1fr]');
	});

	it("puts a Mac's keys with the word's description, so the keys' column stays narrow", async () => {
		await userEvent.click(renderSettings());
		await openAdvanced();

		const option = within(screen.getByRole('dialog')).getByText(
			en.TYPING.KEY_OPTION,
			{ selector: 'kbd' }
		);
		expect(option.closest('dd')).toHaveTextContent(
			en.TYPING.SHORTCUT_DELETE_WORD
		);
		expect(option.closest('dt')).toBeNull();
	});

	it('names the keys in French on a French page', async () => {
		await i18n.changeLanguage('fr');
		renderWithProviders(<TypingSettingsDialog />);

		await userEvent.click(
			screen.getByRole('button', { name: fr.TYPING.SETTINGS })
		);
		await openAdvanced(fr);

		expect(keysShown()).toContain(fr.TYPING.KEY_ESC);
		expect(keysShown()).toContain(fr.TYPING.KEY_BACKSPACE);
	});

	it('shows the accuracy settings with the saved choices (plan 10b)', async () => {
		localStorage.setItem(
			APP_SETTING,
			JSON.stringify({ typing: { errorMode: 'strict' } })
		);
		await userEvent.click(renderSettings());
		await openAdvanced();

		const dialog = screen.getByRole('dialog');
		expect(
			within(dialog).getByRole('heading', {
				name: en.TYPING.SETTING_ACCURACY,
				level: 3,
			})
		).toBeInTheDocument();
		// each setting a group of its own, the saved choice checked, the
		// others their defaults
		const checked = (group: string) =>
			within(within(dialog).getByRole('radiogroup', { name: group })).getByRole(
				'radio',
				{ checked: true }
			);
		expect(checked(en.TYPING.SETTING_ERROR_MODE)).toHaveAccessibleName(
			en.TYPING.ERROR_STRICT
		);
		expect(checked(en.TYPING.SETTING_TYPOGRAPHY)).toHaveAccessibleName(
			en.TYPING.TYPOGRAPHY_RELAXED
		);
		// Space by default since 12.9 (owner: "Default for line ends lets do
		// space instead of enter")
		expect(checked(en.TYPING.SETTING_LINE_BREAKS)).toHaveAccessibleName(
			en.TYPING.BREAKS_SPACE
		);
	});

	it('saves a choice at once, keeping the others (owner, 10b: 2a)', async () => {
		await userEvent.click(renderSettings());
		await openAdvanced();

		// Enter: Space is the default since 12.9
		await userEvent.click(
			screen.getByRole('radio', { name: en.TYPING.BREAKS_ENTER })
		);

		expect(JSON.parse(localStorage.getItem(APP_SETTING)!).typing).toEqual({
			errorMode: 'lenient',
			typography: 'relaxed',
			lineBreaks: 'enter',
			paragraphsPerRun: 1,
			lengthBand: 'any',
			drillMode: 'written',
			drillChunks: 25,
			drillSeconds: 30,
			caretStyle: 'line',
			smoothCaret: true,
			showLiveWpm: true,
			showLiveAccuracy: false,
			visibleLines: 3,
			fontSize: 'xl',
			font: 'style',
		});
		// still open: a choice doesn't close it
		expect(screen.getByRole('dialog')).toBeInTheDocument();
	});

	it('shows the paragraphs per article run, 1 by default, and saves a choice (plan 11e)', async () => {
		await userEvent.click(renderSettings());
		await openAdvanced();
		const dialog = screen.getByRole('dialog');
		const group = within(
			within(dialog).getByRole('region', { name: en.TYPING.SETTING_ARTICLES })
		).getByRole('radiogroup', { name: en.TYPING.SETTING_PARAGRAPHS });

		expect(
			within(group)
				.getAllByRole('radio')
				.map((radio) => radio.textContent)
		).toEqual([
			en.TYPING.PARAGRAPHS_1,
			en.TYPING.PARAGRAPHS_2,
			en.TYPING.PARAGRAPHS_3,
			en.TYPING.PARAGRAPHS_4,
		]);
		expect(
			within(group).getByRole('radio', { checked: true })
		).toHaveAccessibleName(en.TYPING.PARAGRAPHS_1);

		await userEvent.click(
			within(group).getByRole('radio', { name: en.TYPING.PARAGRAPHS_3 })
		);

		expect(JSON.parse(localStorage.getItem(APP_SETTING)!).typing).toMatchObject(
			{ paragraphsPerRun: 3 }
		);
	});

	it('shows the length of quotes, prose and poems, Any by default, each with its limits, and saves a choice (plan 12.5d)', async () => {
		await userEvent.click(renderSettings());
		await openAdvanced();
		const dialog = screen.getByRole('dialog');
		const section = within(dialog).getByRole('region', {
			name: en.TYPING.SETTING_LENGTHS,
		});
		const group = within(section).getByRole('radiogroup', {
			name: en.TYPING.SETTING_LENGTH,
		});

		// after the articles' paragraphs: both choose the text
		const regions = within(dialog)
			.getAllByRole('region')
			.map((region) => region.getAttribute('aria-labelledby'));
		const articles = within(dialog).getByRole('region', {
			name: en.TYPING.SETTING_ARTICLES,
		});
		expect(regions.indexOf(section.getAttribute('aria-labelledby'))).toBe(
			regions.indexOf(articles.getAttribute('aria-labelledby')) + 1
		);
		const radios = within(group).getAllByRole('radio');
		expect(radios.map((radio) => radio.textContent)).toEqual([
			en.TYPING.LENGTH_ANY,
			en.TYPING.LENGTH_SHORT,
			en.TYPING.LENGTH_MEDIUM,
			en.TYPING.LENGTH_LONG,
		]);
		expect(radios.map((radio) => radio.getAttribute('aria-checked'))).toEqual([
			'true',
			'false',
			'false',
			'false',
		]);
		expect(radios[1]).toHaveAccessibleDescription(en.TYPING.LENGTH_SHORT_HINT);

		await userEvent.click(radios[3]);

		expect(JSON.parse(localStorage.getItem(APP_SETTING)!).typing).toMatchObject(
			{ lengthBand: 'long' }
		);
	});

	it('shows the display settings with the saved choices (plan 10d)', async () => {
		localStorage.setItem(
			APP_SETTING,
			JSON.stringify({ typing: { caretStyle: 'block', smoothCaret: false } })
		);
		await userEvent.click(renderSettings());
		await openAdvanced();

		const dialog = screen.getByRole('dialog');
		expect(
			within(dialog).getByRole('heading', {
				name: en.TYPING.SETTING_DISPLAY,
				level: 3,
			})
		).toBeInTheDocument();
		const checked = (group: string) =>
			within(within(dialog).getByRole('radiogroup', { name: group })).getByRole(
				'radio',
				{ checked: true }
			);
		expect(checked(en.TYPING.SETTING_CARET)).toHaveAccessibleName(
			en.TYPING.CARET_BLOCK
		);
		expect(checked(en.TYPING.SETTING_SMOOTH_CARET)).toHaveAccessibleName(
			en.TYPING.SETTING_OFF
		);
	});

	it('saves a display choice at once: the caret, smooth or not', async () => {
		await userEvent.click(renderSettings());
		await openAdvanced();

		await userEvent.click(
			screen.getByRole('radio', { name: en.TYPING.CARET_UNDERLINE })
		);
		// every on/off row has an Off: this one's
		await userEvent.click(
			within(
				screen.getByRole('radiogroup', { name: en.TYPING.SETTING_SMOOTH_CARET })
			).getByRole('radio', { name: en.TYPING.SETTING_OFF })
		);

		expect(JSON.parse(localStorage.getItem(APP_SETTING)!).typing).toMatchObject(
			{ caretStyle: 'underline', smoothCaret: false }
		);
	});

	it('shows the live figures settings, accuracy off and speed on by default (plan 10e)', async () => {
		await userEvent.click(renderSettings());
		await openAdvanced();

		const dialog = screen.getByRole('dialog');
		const checked = (group: string) =>
			within(within(dialog).getByRole('radiogroup', { name: group })).getByRole(
				'radio',
				{ checked: true }
			);
		expect(checked(en.TYPING.SETTING_LIVE_SPEED)).toHaveAccessibleName(
			en.TYPING.SETTING_ON
		);
		expect(checked(en.TYPING.SETTING_LIVE_ACCURACY)).toHaveAccessibleName(
			en.TYPING.SETTING_OFF
		);
	});

	it('saves the live figures choices at once', async () => {
		await userEvent.click(renderSettings());
		await openAdvanced();
		const group = (name: string) =>
			within(screen.getByRole('radiogroup', { name }));

		await userEvent.click(
			group(en.TYPING.SETTING_LIVE_SPEED).getByRole('radio', {
				name: en.TYPING.SETTING_OFF,
			})
		);
		await userEvent.click(
			group(en.TYPING.SETTING_LIVE_ACCURACY).getByRole('radio', {
				name: en.TYPING.SETTING_ON,
			})
		);

		expect(JSON.parse(localStorage.getItem(APP_SETTING)!).typing).toMatchObject(
			{ showLiveWpm: false, showLiveAccuracy: true }
		);
	});

	it('opens on the general settings only: Mistakes, the text size and the live speed (owner, 12.10: "very big and daunting")', async () => {
		await userEvent.click(renderSettings());
		const dialog = screen.getByRole('dialog', { name: en.TYPING.SETTINGS });

		// the three, in the accuracy's then the display's order (12.9)
		const names = within(dialog)
			.getAllByRole('radiogroup')
			.map((group) => group.getAttribute('aria-labelledby'))
			.map((id) => document.getElementById(id!)!.textContent);
		expect(names).toEqual([
			en.TYPING.SETTING_ERROR_MODE,
			en.TYPING.SETTING_FONT_SIZE,
			en.TYPING.SETTING_LIVE_SPEED,
		]);
		// nothing else shown: no section, no font, no shortcuts
		expect(within(dialog).queryAllByRole('heading', { level: 3 })).toEqual([]);
		expect(
			within(dialog).queryByRole('combobox', { name: en.TYPING.SETTING_FONT })
		).not.toBeInTheDocument();
		expect(
			within(dialog).getByRole('button', {
				name: en.TYPING.SETTINGS_ADVANCED,
			})
		).toHaveAttribute('aria-expanded', 'false');
	});

	it('shows everything else under Advanced settings, in their sections, and hides it again (owner, 12.10: "an advanced setting where it will show everything")', async () => {
		await userEvent.click(renderSettings());
		const dialog = screen.getByRole('dialog', { name: en.TYPING.SETTINGS });
		const advanced = within(dialog).getByRole('button', {
			name: en.TYPING.SETTINGS_ADVANCED,
		});

		await userEvent.click(advanced);

		expect(advanced).toHaveAttribute('aria-expanded', 'true');
		// Display under Accuracy (owner, 12.9), then the rest
		expect(
			within(dialog)
				.getAllByRole('heading', { level: 3 })
				.map((heading) => heading.textContent)
		).toEqual([
			en.TYPING.SETTING_ACCURACY,
			en.TYPING.SETTING_DISPLAY,
			en.TYPING.SETTING_ARTICLES,
			en.TYPING.SETTING_LENGTHS,
			en.TYPING.SHORTCUTS,
		]);
		// the general three still first, the others after them
		expect(within(dialog).getAllByRole('radiogroup')).toHaveLength(11);
		expect(
			within(dialog).getByRole('combobox', { name: en.TYPING.SETTING_FONT })
		).toBeInTheDocument();

		await userEvent.click(advanced);

		expect(advanced).toHaveAttribute('aria-expanded', 'false');
		expect(within(dialog).getAllByRole('radiogroup')).toHaveLength(3);
	});

	it('keeps Advanced open as left while the page stays', async () => {
		const gear = renderSettings();
		await userEvent.click(gear);
		await openAdvanced();
		await userEvent.keyboard('{Escape}');
		await waitFor(() =>
			expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
		);

		await userEvent.click(gear);

		expect(
			screen.getByRole('button', { name: en.TYPING.SETTINGS_ADVANCED })
		).toHaveAttribute('aria-expanded', 'true');
	});

	it('shows the lines and text size, 3 and extra large by default, and saves a choice (plan 10f; Extra Large since 12.9)', async () => {
		await userEvent.click(renderSettings());
		await openAdvanced();
		const group = (name: string) =>
			within(screen.getByRole('radiogroup', { name }));

		expect(
			group(en.TYPING.SETTING_LINES).getByRole('radio', { checked: true })
		).toHaveAccessibleName(en.TYPING.LINES_3);
		// owner, 12.9: "default for text size, lets do extra large"
		expect(
			group(en.TYPING.SETTING_FONT_SIZE).getByRole('radio', { checked: true })
		).toHaveAccessibleName(en.TYPING.SIZE_XL);

		await userEvent.click(
			group(en.TYPING.SETTING_LINES).getByRole('radio', {
				name: en.TYPING.LINES_5,
			})
		);
		await userEvent.click(
			group(en.TYPING.SETTING_FONT_SIZE).getByRole('radio', {
				name: en.TYPING.SIZE_MD,
			})
		);

		expect(JSON.parse(localStorage.getItem(APP_SETTING)!).typing).toMatchObject(
			{ visibleLines: 5, fontSize: 'md' }
		);
	});

	it("lists the fonts by name in a dropdown, the style's own first, and saves a choice (owner, 10g)", async () => {
		await userEvent.click(renderSettings());
		await openAdvanced();
		const font = screen.getByRole('combobox', {
			name: en.TYPING.SETTING_FONT,
		});

		// Classic's text font by its name, not "Default" (owner)
		expect(font).toHaveDisplayValue(STYLE_FONT_NAME.classic);
		expect(
			within(font)
				.getAllByRole('option')
				.map((option) => option.textContent)
		).toEqual([STYLE_FONT_NAME.classic, TYPING_FONT_NAME['plex-mono']]);
		// one explanation for the row, whatever is picked (owner, 10g)
		expect(font).toHaveAccessibleDescription(en.TYPING.FONT_HINT);
		// each font's name drawn in that font (owner, 10g)
		expect(font).toHaveClass('font-typing');

		await userEvent.selectOptions(font, TYPING_FONT_NAME['plex-mono']);

		expect(JSON.parse(localStorage.getItem(APP_SETTING)!).typing).toMatchObject(
			{ font: 'plex-mono' }
		);
		expect(font).toHaveAccessibleDescription(en.TYPING.FONT_HINT);
		expect(font).toHaveClass('font-plex-mono');
	});

	it("names Modern's own font in the Modern style", async () => {
		localStorage.setItem(
			APP_SETTING,
			JSON.stringify({ visualStyle: 'modern' })
		);
		await userEvent.click(renderSettings());
		await openAdvanced();

		expect(
			screen.getByRole('combobox', { name: en.TYPING.SETTING_FONT })
		).toHaveDisplayValue(STYLE_FONT_NAME.modern);
	});

	it('says the caret jumps anyway when the device asks for less motion', async () => {
		vi.spyOn(window, 'matchMedia').mockImplementation(
			(query: string) =>
				({
					matches: query === '(prefers-reduced-motion: reduce)',
					media: query,
					addEventListener: () => {},
					removeEventListener: () => {},
				}) as unknown as MediaQueryList
		);
		await userEvent.click(renderSettings());
		await openAdvanced();

		// smooth is on (the default), but the device's setting wins
		expect(
			screen.getByText(en.TYPING.SMOOTH_REDUCED_MOTION, { selector: 'p' })
		).toBeVisible();
	});

	it('closes on Escape, focus back on the gear', async () => {
		const gear = renderSettings();
		await userEvent.click(gear);

		await userEvent.keyboard('{Escape}');

		await waitFor(() =>
			expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
		);
		await waitFor(() => expect(gear).toHaveFocus());
	});
});
