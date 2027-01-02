import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
	stubLayout,
	stubResizeObserver,
} from '@/__tests__/helpers/layoutStubs';
import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import { PageBarSlot } from '@/components/layout/header/PageBar';
import type { Credit } from '@/components/typing/content/AttributionLine';
import TextChoices, {
	type ShownKind,
} from '@/components/typing/toolbar/TextChoices';
import { PARENT_SITE } from '@/constants/site';
import i18n from '@/i18n/config';
import en from '@/i18n/en/common.json';
import fr from '@/i18n/fr/common.json';
import { isInPageNavigation } from '@/utils/a11y/inPageNavigation';

/**
 * Each kind's address, with a search or none, as the home page gives them
 * (simplified).
 *
 * @param kind - The kind.
 * @param search - The search to keep.
 * @returns Its address.
 */
const addressOf = (kind: ShownKind, search: string | null) => ({
	search: `?kind=${kind}${search === null ? '' : `&q=${search}`}`,
});

/** Told when a search is sent (the page then focuses the text). */
let searched = 0;

/**
 * Shows the address, and how it last changed.
 *
 * @returns The two.
 */
function Address() {
	const location = useLocation();
	const how = useNavigationType();
	return (
		<>
			<span data-testid="address">{location.search}</span>
			<span data-testid="how">
				{how}
				{isInPageNavigation(location.state) ? ', in the page' : ''}
			</span>
		</>
	);
}

/**
 * Renders the row for a kind, and the address; the header's bar first,
 * where the row goes, as the header draws it above the page.
 *
 * @param kind - The kind of the text shown.
 * @param search - The search on, if any.
 * @param credits - The text's credits, if it has any (an article's).
 * @param options - The kind's own choices, if it has any (a drill's).
 * @param choices - The kind's choices for its texts, if it has any (a
 *   drill's lengths, 12.13c).
 * @returns Testing Library's result.
 */
const renderRow = (
	kind: ShownKind = 'practice',
	search: string | null = null,
	credits?: readonly Credit[],
	options?: ReactNode,
	choices?: ReactNode
) => {
	searched = 0;
	return renderWithProviders(
		<>
			<PageBarSlot />
			<TextChoices
				kind={kind}
				search={search}
				addressOf={addressOf}
				onSearch={() => (searched += 1)}
				credits={credits}
				options={options}
				choices={choices}
			/>
			<Address />
		</>,
		{ route: `/?kind=${kind}&id=1${search === null ? '' : `&q=${search}`}` }
	);
};

/** The kind's dropdown: base-ui's Select trigger, a button (owner, 0.7.1). */
const dropdown = () => screen.getByRole('combobox', { name: en.TYPING.KIND });

/**
 * Chooses a kind as a pointer does: opens the dropdown's list, then clicks
 * the kind.
 *
 * @param user - The test's user.
 * @param name - The kind's name.
 */
async function chooseKind(user: UserEvent, name: string) {
	await user.click(dropdown());
	await user.click(await screen.findByRole('option', { name }));
}

afterEach(async () => {
	await i18n.changeLanguage('en');
	localStorage.clear();
});

describe('TextChoices (plan 11g-3a)', () => {
	it('shows the kind of the text, in a dropdown named for screen readers', () => {
		renderRow('article');

		expect(dropdown()).toHaveTextContent(en.TYPING.KIND_ARTICLE);
		// the app's own list (owner, 0.7.1): a button opening it
		expect(dropdown().tagName).toBe('BUTTON');
	});

	it('lists Practice, News, Quotes, Prose, Poems then Drills in its own list, each with what it is (owner, 11g: 1b; 0.7.1; 12.5b; 12.5c: 1b; 12.5e)', async () => {
		const user = userEvent.setup();
		renderRow();

		await user.click(dropdown());

		const options = await screen.findAllByRole('option');
		expect(options).toHaveLength(6);
		expect(options[5]).toHaveAccessibleName(en.TYPING.KIND_DRILL);
		expect(options[5]).toHaveAccessibleDescription(en.TYPING.KIND_DRILL_HINT);
		expect(options[2]).toHaveAccessibleName(en.TYPING.KIND_QUOTE);
		expect(options[2]).toHaveAccessibleDescription(en.TYPING.KIND_QUOTE_HINT);
		expect(options[3]).toHaveAccessibleName(en.TYPING.KIND_PROSE);
		expect(options[3]).toHaveAccessibleDescription(en.TYPING.KIND_PROSE_HINT);
		expect(options[4]).toHaveAccessibleName(en.TYPING.KIND_POEM);
		expect(options[4]).toHaveAccessibleDescription(en.TYPING.KIND_POEM_HINT);
		expect(options[0]).toHaveAccessibleName(en.TYPING.KIND_PRACTICE);
		expect(options[0]).toHaveAccessibleDescription(
			en.TYPING.KIND_PRACTICE_HINT
		);
		expect(options[1]).toHaveAccessibleName(en.TYPING.KIND_ARTICLE);
		expect(options[1]).toHaveAccessibleDescription(
			en.TYPING.KIND_ARTICLE_HINT.replace('{{parentSite}}', PARENT_SITE.name)
		);
		// the kind shown is the one chosen
		expect(options[0]).toHaveAttribute('aria-selected', 'true');
	});

	it("says what the kind is, under the row, as the dropdown's description", () => {
		renderRow('practice');
		expect(dropdown()).toHaveAccessibleDescription(
			en.TYPING.KIND_PRACTICE_HINT
		);

		renderRow('article');
		expect(
			screen.getAllByRole('combobox', { name: en.TYPING.KIND })[1]
		).toHaveAccessibleDescription(
			en.TYPING.KIND_ARTICLE_HINT.replace('{{parentSite}}', PARENT_SITE.name)
		);
	});

	it("goes to the kind chosen, as the page's own change, focus kept on the dropdown", async () => {
		const user = userEvent.setup();
		renderRow('practice');

		await chooseKind(user, en.TYPING.KIND_ARTICLE);

		await waitFor(() =>
			expect(screen.getByTestId('address')).toHaveTextContent('?kind=article')
		);
		// a new entry, so Back returns; the page's own: focus and scroll stay
		expect(screen.getByTestId('how')).toHaveTextContent('PUSH, in the page');
		await waitFor(() => expect(dropdown()).toHaveFocus());
	});

	it('lets the letters typed on the dropdown go to the text, choosing nothing (useTypeToFocus)', async () => {
		const user = userEvent.setup();
		renderRow();

		// a letter would otherwise pick a kind by its first letter (base-ui's
		// closed-trigger typeahead commits it, as a native dropdown does), and
		// a visitor starting to type would switch kinds without meaning to
		expect(dropdown()).toHaveAttribute('data-letters-to-text');
		dropdown().focus();
		await user.keyboard('n');

		expect(screen.getByTestId('address')).toHaveTextContent(
			'?kind=practice&id=1'
		);
		expect(dropdown()).toHaveTextContent(en.TYPING.KIND_PRACTICE);
	});

	it('holds no New Text: it is under the text, beside Restart (owner, 0.7.1)', () => {
		renderRow('article');

		expect(screen.queryByText(en.TYPING.NEW_TEXT)).not.toBeInTheDocument();
	});

	it('puts the kind on the left and the gear on the right (owner, 10a)', () => {
		renderRow();

		const gear = screen.getByRole('button', { name: en.TYPING.SETTINGS });
		expect(
			dropdown().compareDocumentPosition(gear) &
				Node.DOCUMENT_POSITION_FOLLOWING
		).toBeTruthy();
		expect(gear.parentElement).toHaveClass('ml-auto');
	});

	it('is written in French on a French page', async () => {
		await i18n.changeLanguage('fr');
		renderRow('article');

		const french = screen.getByRole('combobox', { name: fr.TYPING.KIND });
		expect(french).toHaveTextContent(fr.TYPING.KIND_ARTICLE);
		expect(french).toHaveAccessibleDescription(
			fr.TYPING.KIND_ARTICLE_HINT.replace('{{parentSite}}', PARENT_SITE.name)
		);
		expect(
			screen.getByRole('button', { name: fr.TYPING.SETTINGS })
		).toBeInTheDocument();
	});

	it('keeps the search when the kind changes: it searches the kind shown (owner, 11g-3b: 3a)', async () => {
		const user = userEvent.setup();
		renderRow('article', 'cat');

		await chooseKind(user, en.TYPING.KIND_PRACTICE);

		await waitFor(() =>
			expect(screen.getByTestId('address')).toHaveTextContent(
				'?kind=practice&q=cat'
			)
		);
	});
});

describe('TextChoices, the search (plan 11g-3b)', () => {
	/**
	 * The phone's 🔍 button, which opens the field (the search's only
	 * button named so since 0.7.1: the field has none of its own).
	 */
	const openButton = () =>
		screen.getByRole('button', { name: en.TYPING.SEARCH });

	/** The search field, named for the kind shown. */
	const field = (name = en.TYPING.SEARCH_PRACTICE) =>
		screen.getByRole('searchbox', { name });

	it("is named for the kind shown, its hint the same words, as long as the backend's", () => {
		renderRow('article');

		const news = field(en.TYPING.SEARCH_ARTICLE);
		expect(news).toHaveAttribute('placeholder', en.TYPING.SEARCH_ARTICLE);
		expect(news).toHaveAttribute('maxlength', '200');
		expect(screen.getByRole('search')).toContainElement(news);
	});

	it('is always shown from tablet width, behind its button on a phone (owner, 11g-3b: 1a)', () => {
		renderRow();

		expect(screen.getByRole('search')).toHaveClass('max-md:hidden', 'md:flex');
		const open = openButton();
		expect(open).toHaveClass('md:hidden');
		expect(open).toHaveAttribute('aria-expanded', 'false');
	});

	it("searches on Enter, as the page's own change, and tells the page", async () => {
		const user = userEvent.setup();
		renderRow('article');

		await user.type(field(en.TYPING.SEARCH_ARTICLE), '  cat   food {Enter}');

		await waitFor(() =>
			expect(screen.getByTestId('address')).toHaveTextContent(
				'?kind=article&q=cat food'
			)
		);
		expect(screen.getByTestId('how')).toHaveTextContent('PUSH, in the page');
		expect(searched).toBe(1);
	});

	it('has no button of its own: its 🔍 is drawn inside the field, Enter sends (owner, 0.7.1)', () => {
		renderRow();

		const form = screen.getByRole('search');
		// one field, so Enter sends it (HTML's implicit submission)
		expect(form.querySelector('[type="submit"]')).toBeNull();
		expect(form.querySelectorAll('input')).toHaveLength(1);
		// the icon before the field, for the eye only
		const icon = form.querySelector('svg')!;
		expect(icon).toHaveAttribute('aria-hidden', 'true');
		expect(
			icon.compareDocumentPosition(field()) & Node.DOCUMENT_POSITION_FOLLOWING
		).toBeTruthy();
		// the phone's 🔍 is the one button named "Search"
		expect(openButton()).toHaveAttribute('aria-expanded', 'false');
	});

	it('is about 320 px wide from tablet width, its icons inside its box (owner, 0.7.1)', () => {
		renderRow('article', 'cat');

		const form = screen.getByRole('search');
		expect(form).toHaveClass('md:w-80');
		// across the row on a phone only, a search on or not (a plain flex-1
		// stretched it on a desktop with a search on: seen in 0.7.1's shots)
		const grows = [...form.classList].filter((name) => name.endsWith('flex-1'));
		expect(grows).toEqual(['max-md:flex-1']);
		// 🔍 and ✕ sit over the field, which keeps room for them
		const clear = screen.getByRole('button', { name: en.TYPING.SEARCH_CLEAR });
		expect(clear).toHaveClass('absolute');
		expect(form.querySelector('svg')).toHaveClass('absolute');
		expect(field(en.TYPING.SEARCH_ARTICLE)).toHaveClass('pl-9', 'pr-9');
	});

	it('shows ✕ once something is typed, which empties the field, focus kept, nothing sent (owner, 0.7.1)', async () => {
		const user = userEvent.setup();
		renderRow();
		// none typed, none on: only a phone's open field has ✕, to close it
		expect(
			screen.getByRole('button', { name: en.TYPING.SEARCH_CLOSE })
		).toHaveClass('md:hidden');

		await user.type(field(), 'cat');
		const clear = screen.getByRole('button', { name: en.TYPING.SEARCH_CLEAR });
		expect(clear).not.toHaveClass('md:hidden');
		await user.click(clear);

		expect(field()).toHaveValue('');
		expect(field()).toHaveFocus();
		expect(screen.getByTestId('address')).toHaveTextContent(
			'?kind=practice&id=1'
		);
		expect(searched).toBe(0);
	});

	it('changes nothing for an empty search with none on', async () => {
		const user = userEvent.setup();
		renderRow();

		await user.type(field(), '   {Enter}');

		expect(screen.getByTestId('address')).toHaveTextContent(
			'?kind=practice&id=1'
		);
		expect(searched).toBe(0);
	});

	it('shows the search on, and clears it with ✕', async () => {
		const user = userEvent.setup();
		renderRow('article', 'cat');

		expect(field(en.TYPING.SEARCH_ARTICLE)).toHaveValue('cat');
		// shown at every width while a search is on (owner, 11g-3b: 2a)
		expect(screen.getByRole('search')).not.toHaveClass('max-md:hidden');
		await user.click(
			screen.getByRole('button', { name: en.TYPING.SEARCH_CLEAR })
		);

		await waitFor(() =>
			expect(screen.getByTestId('address')).toHaveTextContent('?kind=article')
		);
		expect(screen.getByTestId('address')).not.toHaveTextContent('q=');
	});

	it('clears it with an empty search too', async () => {
		const user = userEvent.setup();
		renderRow('article', 'cat');

		await user.clear(field(en.TYPING.SEARCH_ARTICLE));
		await user.type(field(en.TYPING.SEARCH_ARTICLE), '{Enter}');

		await waitFor(() =>
			expect(screen.getByTestId('address')).not.toHaveTextContent('q=')
		);
	});

	it('opens on a phone in the row’s place, focus in the field; ✕ closes it, focus back (2a)', async () => {
		const user = userEvent.setup();
		renderRow();

		await user.click(openButton());

		expect(field()).toHaveFocus();
		expect(screen.getByRole('search')).not.toHaveClass('max-md:hidden');
		// the kind and the gear make room while it's open
		expect(dropdown().parentElement).toHaveClass('max-md:hidden');
		expect(
			screen.getByRole('button', { name: en.TYPING.SETTINGS }).parentElement
		).toHaveClass('max-md:hidden');

		await user.click(
			screen.getByRole('button', { name: en.TYPING.SEARCH_CLOSE })
		);

		expect(screen.getByRole('search')).toHaveClass('max-md:hidden');
		await waitFor(() => expect(openButton()).toHaveFocus());
	});

	it('is written in French on a French page', async () => {
		await i18n.changeLanguage('fr');
		renderRow('practice', 'chat');

		expect(field(fr.TYPING.SEARCH_PRACTICE)).toHaveValue('chat');
		expect(
			screen.getByRole('button', { name: fr.TYPING.SEARCH_CLEAR })
		).toBeInTheDocument();
	});
});

/**
 * An article's credit, as the home page gives it.
 *
 * @param title - Its title.
 * @param id - Its id.
 * @returns The credit.
 */
const creditFor = (title: string, id: string): Credit => ({
	title,
	attribution: {
		type: 'publisher',
		publisher: PARENT_SITE.name,
		sourceUrl: `${PARENT_SITE.url}/article/${id}`,
	},
});

const CAT = creditFor(
	'Cat Wins Election',
	'0ca44d28-1e3a-494d-bfbb-23948b6d4e96'
);
const DOG = creditFor(
	'Dog Joins Senate',
	'7d1e5f3a-2b4c-4d6e-8f90-a1b2c3d4e5f6'
);

/** The News kind's description, as drawn. */
const NEWS_HINT = en.TYPING.KIND_ARTICLE_HINT.replace(
	'{{parentSite}}',
	PARENT_SITE.name
);

/**
 * The header's bar, where the row is drawn.
 *
 * @returns Its element.
 */
const headerBar = () => document.querySelector<HTMLElement>('[data-page-bar]')!;

describe("TextChoices, in the header's bar (owner, 0.7.1)", () => {
	it("draws the kind, the search and the gear in the header's bar, the text's line in the page", () => {
		renderRow();

		const bar = headerBar();
		expect(within(bar).getByRole('combobox', { name: en.TYPING.KIND })).toBe(
			dropdown()
		);
		expect(within(bar).getByRole('search')).toBeInTheDocument();
		expect(
			within(bar).getByRole('button', { name: en.TYPING.SETTINGS })
		).toBeInTheDocument();
		const line = screen.getByText(en.TYPING.KIND_PRACTICE_HINT);
		expect(bar).not.toContainElement(line);
		// still the dropdown's description, from the page below
		expect(dropdown()).toHaveAccessibleDescription(
			en.TYPING.KIND_PRACTICE_HINT
		);
	});

	it("keeps an article's credit in the page too", () => {
		renderRow('article', null, [CAT]);

		const credit = screen.getByRole('link', {
			name: en.TYPING.CREDIT_LINK.replace('{{title}}', CAT.title).replace(
				'{{publisher}}',
				PARENT_SITE.name
			),
		});
		expect(headerBar()).not.toContainElement(credit);
	});
});

describe("TextChoices, the text's line (owner, 0.7.1)", () => {
	it("shows the text's credit under the row, in place of the kind's description", () => {
		renderRow('article', null, [CAT]);

		const credit = screen.getByRole('link', {
			name: en.TYPING.CREDIT_LINK.replace('{{title}}', CAT.title).replace(
				'{{publisher}}',
				PARENT_SITE.name
			),
		});
		expect(credit).toHaveAttribute('href', CAT.attribution.sourceUrl);
		// under the row: after its last control, the gear
		const gear = screen.getByRole('button', { name: en.TYPING.SETTINGS });
		expect(
			gear.compareDocumentPosition(credit) & Node.DOCUMENT_POSITION_FOLLOWING
		).toBeTruthy();
		expect(screen.getByText(NEWS_HINT)).not.toBeVisible();
	});

	it("keeps the kind's description for screen readers while the credit shows", () => {
		renderRow('article', null, [CAT]);

		expect(dropdown()).toHaveAccessibleDescription(NEWS_HINT);
	});

	it("shows the kind's description with no credit: a Practice text, or an article on its way", () => {
		for (const kind of ['practice', 'article'] as const) {
			const { unmount } = renderRow(kind, null, []);
			const hint =
				kind === 'practice' ? en.TYPING.KIND_PRACTICE_HINT : NEWS_HINT;

			expect(screen.getByText(hint)).toBeVisible();
			expect(dropdown()).toHaveAccessibleDescription(hint);
			expect(screen.queryByRole('link')).not.toBeInTheDocument();
			unmount();
		}
	});

	it('names each article of a run over several, in order (plan 11g-2)', () => {
		renderRow('article', null, [CAT, DOG]);

		expect(
			screen.getAllByRole('link').map((link) => link.getAttribute('href'))
		).toEqual([CAT.attribution.sourceUrl, DOG.attribution.sourceUrl]);
	});
});

describe('TextChoices, quotes (plan 12.5b)', () => {
	it("goes to Quotes when chosen, the search kept, as the page's own change", async () => {
		const user = userEvent.setup();
		renderRow('practice', 'cat');

		await chooseKind(user, en.TYPING.KIND_QUOTE);

		await waitFor(() =>
			expect(screen.getByTestId('address')).toHaveTextContent(
				'?kind=quote&q=cat'
			)
		);
		expect(screen.getByTestId('how')).toHaveTextContent('PUSH, in the page');
	});

	it('names the search for quotes, its hint the same words', () => {
		renderRow('quote');

		const search = screen.getByRole('searchbox', {
			name: en.TYPING.SEARCH_QUOTE,
		});
		expect(search).toHaveAttribute('placeholder', en.TYPING.SEARCH_QUOTE);
	});

	it('keeps what the kind is to one line, cut with "…" where it doesn\'t fit (owner\'s wording, 12.5b)', () => {
		renderRow('quote');

		// jsdom draws nothing: e2e/language.spec.ts measures it at 320 px
		const line = screen.getByText(en.TYPING.KIND_QUOTE_HINT);
		expect(line).toHaveClass('truncate');
		expect(dropdown()).toHaveAccessibleDescription(en.TYPING.KIND_QUOTE_HINT);
	});

	it("shows a quote's credit in the text's line, in place of what the kind is", () => {
		renderRow('quote', null, [
			{
				title: 'The cat on the third floor keeps its own…',
				attribution: {
					type: 'work',
					author: 'Mara Quill',
					workTitle: 'Notes from the Third Floor',
					year: 1911,
				},
			},
		]);

		expect(
			screen.getByText('Notes from the Third Floor').closest('p')
		).toHaveTextContent('Mara Quill, Notes from the Third Floor (1911)');
		expect(screen.getByText(en.TYPING.KIND_QUOTE_HINT)).not.toBeVisible();
	});
});

describe('TextChoices, Prose and Poems (plan 12.5c)', () => {
	it("goes to Prose or Poems when chosen, the search kept, as the page's own change", async () => {
		const user = userEvent.setup();
		renderRow('quote', 'cat');

		await chooseKind(user, en.TYPING.KIND_POEM);

		await waitFor(() =>
			expect(screen.getByTestId('address')).toHaveTextContent(
				'?kind=poem&q=cat'
			)
		);
		expect(screen.getByTestId('how')).toHaveTextContent('PUSH, in the page');

		await chooseKind(user, en.TYPING.KIND_PROSE);

		await waitFor(() =>
			expect(screen.getByTestId('address')).toHaveTextContent(
				'?kind=prose&q=cat'
			)
		);
	});

	it('shows each one in the dropdown, says what it is, and names the search for it', () => {
		for (const [kind, name, hint, search] of [
			[
				'prose',
				en.TYPING.KIND_PROSE,
				en.TYPING.KIND_PROSE_HINT,
				en.TYPING.SEARCH_PROSE,
			],
			[
				'poem',
				en.TYPING.KIND_POEM,
				en.TYPING.KIND_POEM_HINT,
				en.TYPING.SEARCH_POEM,
			],
		] as const) {
			const { unmount } = renderRow(kind);

			expect(dropdown()).toHaveTextContent(name);
			expect(dropdown()).toHaveAccessibleDescription(hint);
			expect(screen.getByText(hint)).toBeVisible();
			expect(screen.getByRole('searchbox', { name: search })).toHaveAttribute(
				'placeholder',
				search
			);
			unmount();
		}
	});
});

describe('TextChoices, drills (plan 12.5e)', () => {
	it("goes to Drills when chosen, as the page's own change", async () => {
		const user = userEvent.setup();
		renderRow('practice');

		await chooseKind(user, en.TYPING.KIND_DRILL);

		await waitFor(() =>
			expect(screen.getByTestId('address')).toHaveTextContent('?kind=drill')
		);
		expect(screen.getByTestId('how')).toHaveTextContent('PUSH, in the page');
	});

	it("draws the kind's own choices in the search's place: no search, no 🔍 (owner, 12.5e: 1a)", () => {
		renderRow(
			'drill',
			null,
			undefined,
			<button type="button">Lesson 7</button>
		);

		const bar = headerBar();
		const lesson = within(bar).getByRole('button', { name: 'Lesson 7' });
		expect(within(bar).queryByRole('search')).not.toBeInTheDocument();
		expect(
			within(bar).queryByRole('button', { name: en.TYPING.SEARCH })
		).not.toBeInTheDocument();
		// after the kind, before the gear
		const gear = within(bar).getByRole('button', { name: en.TYPING.SETTINGS });
		expect(
			dropdown().compareDocumentPosition(lesson) &
				Node.DOCUMENT_POSITION_FOLLOWING
		).toBeTruthy();
		expect(
			lesson.compareDocumentPosition(gear) & Node.DOCUMENT_POSITION_FOLLOWING
		).toBeTruthy();
	});

	it("says what Drills is in the text's line, as the dropdown's description", () => {
		renderRow(
			'drill',
			null,
			undefined,
			<button type="button">Lesson 7</button>
		);

		expect(dropdown()).toHaveTextContent(en.TYPING.KIND_DRILL);
		expect(dropdown()).toHaveAccessibleDescription(en.TYPING.KIND_DRILL_HINT);
		expect(screen.getByText(en.TYPING.KIND_DRILL_HINT)).toBeVisible();
	});
});

describe("TextChoices, a drill's lesson and its choices (owner, 12.13c)", () => {
	afterEach(() => {
		vi.restoreAllMocks();
	});

	/**
	 * Renders Drills with its lesson's dropdown and its choices' stand-in,
	 * the row laid out: 343 px, the kind, the lesson and the gear 80 px each.
	 *
	 * @param choicesWidth - The choices' width.
	 * @returns The lesson's stand-in.
	 */
	function renderDrill(choicesWidth: number) {
		layRowOut(() => 343, choicesWidth);
		renderRow(
			'drill',
			null,
			undefined,
			<button type="button">Lesson 7</button>,
			<button type="button" data-testid="choice">
				As written
			</button>
		);
		return screen.getByRole('button', { name: 'Lesson 7' });
	}

	it("keeps the lesson's dropdown at its own width while the choices are in the row (shrink-0), so the room measured is the room there is", () => {
		// the row leaves 343 - 3 × 80 = 103 px
		const lesson = renderDrill(90);

		expect(headerBar()).toContainElement(screen.getByTestId('choice'));
		expect(lesson.parentElement).toHaveClass('shrink-0');
		expect(lesson.parentElement).not.toHaveClass('min-w-0');
		// 8 px between a drill's three boxes, as the row between its items
		expect(screen.getByTestId('choice').parentElement).toHaveClass('gap-2');
	});

	it('lets it shrink with the row on a phone once the choices are below (min-w-0)', () => {
		const lesson = renderDrill(150);

		expect(headerBar()).not.toContainElement(screen.getByTestId('choice'));
		expect(lesson.parentElement).toHaveClass('min-w-0');
		// 8 px apart on the line below too (gap-x-4 until 12.13c)
		expect(screen.getByTestId('choice').parentElement).toHaveClass('gap-2');
		// as wide as they are there, not the line (w-fit, up to the line): the
		// line's width, measured in their place, never fitted the row again
		// once the window widened (the owner's bug, 12.13c)
		expect(screen.getByTestId('choice').parentElement).toHaveClass(
			'w-fit',
			'max-w-full'
		);
		expect(screen.getByTestId('choice').parentElement).not.toHaveClass(
			'gap-x-4'
		);
	});
});

/**
 * Lays the bar's row out as a browser would, as far as the choices need:
 * the row as wide as given, each item in it 80 px (the search 0, as on a
 * phone, where it's hidden), the choices' stand-in as wide as given.
 *
 * @param rowWidth - The row's width.
 * @param choicesWidth - The choices' width.
 */
function layRowOut(rowWidth: () => number, choicesWidth: number) {
	stubLayout((element) => {
		const box = (width: number) => ({ left: 0, top: 0, width, height: 36 });
		if (element.hasAttribute('data-toolbar-row')) return box(rowWidth());
		if (element.querySelector('[data-testid="choice"]')) {
			return box(choicesWidth);
		}
		if (element.parentElement?.hasAttribute('data-toolbar-row')) {
			return box(element.getAttribute('role') === 'search' ? 0 : 80);
		}
		return box(0);
	});
}

/**
 * Renders the row for News with its own choices (12.13a).
 *
 * @returns The choices' stand-in, a button.
 */
function renderWithChoices() {
	renderWithProviders(
		<>
			<PageBarSlot />
			<TextChoices
				kind="article"
				search={null}
				addressOf={addressOf}
				onSearch={() => {}}
				choices={
					<button type="button" data-testid="choice">
						Paragraphs 2
					</button>
				}
			/>
		</>,
		{ route: '/?kind=article' }
	);
	return screen.getByRole('button', { name: 'Paragraphs 2' });
}

/**
 * Whether the choices are on their own line under the bar, above the
 * text's line.
 *
 * @param choices - The choices' stand-in.
 * @returns Whether they are.
 */
function onTheLineBelow(choices: HTMLElement) {
	const line = screen.getByText(
		en.TYPING.KIND_ARTICLE_HINT.replace('{{parentSite}}', PARENT_SITE.name)
	);
	return (
		!headerBar().contains(choices) &&
		Boolean(
			choices.compareDocumentPosition(line) & Node.DOCUMENT_POSITION_FOLLOWING
		) &&
		// a line of their own: the text's line isn't in it
		!choices.parentElement?.contains(line)
	);
}

describe('TextChoices, the kind\'s own choices (owner, 12.13a: "Row where it fits")', () => {
	afterEach(() => {
		vi.restoreAllMocks();
		vi.unstubAllGlobals();
	});

	it("draws them in the bar's row where they fit, after the search, before the gear, 8 px after it as the search after the kind (gap-2)", () => {
		// the row leaves 343 - 80 - 80 = 183 px (no gap in jsdom)
		layRowOut(() => 343, 150);

		const choices = renderWithChoices();

		const bar = headerBar();
		expect(bar).toContainElement(choices);
		const search = within(bar).getByRole('search');
		const gear = within(bar).getByRole('button', { name: en.TYPING.SETTINGS });
		expect(
			search.compareDocumentPosition(choices) & Node.DOCUMENT_POSITION_FOLLOWING
		).toBeTruthy();
		expect(
			choices.compareDocumentPosition(gear) & Node.DOCUMENT_POSITION_FOLLOWING
		).toBeTruthy();
		// the row's own gap, nothing more (ml-2 made it 16 px)
		expect(choices.parentElement).not.toHaveClass('ml-2');
		expect(choices.parentElement?.parentElement).toHaveClass('gap-2');
	});

	it("draws them under the bar where they don't fit, on their own line above the text's line", () => {
		layRowOut(() => 343, 200);

		expect(onTheLineBelow(renderWithChoices())).toBe(true);
	});

	it('moves them into the row when the room grows, and back out when it shrinks', () => {
		let rowWidth = 300;
		layRowOut(() => rowWidth, 150);
		const { resizeAll } = stubResizeObserver();

		expect(onTheLineBelow(renderWithChoices())).toBe(true);

		rowWidth = 400;
		act(() => resizeAll());
		expect(headerBar()).toContainElement(screen.getByTestId('choice'));

		rowWidth = 300;
		act(() => resizeAll());
		expect(onTheLineBelow(screen.getByTestId('choice'))).toBe(true);
	});
});
