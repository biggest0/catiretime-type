import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useLocation, useNavigationType } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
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
 * Renders the row for a kind, and the address.
 *
 * @param kind - The kind of the text shown.
 * @param search - The search on, if any.
 * @returns Testing Library's result.
 */
const renderRow = (
	kind: ShownKind = 'practice',
	search: string | null = null
) => {
	searched = 0;
	return renderWithProviders(
		<>
			<TextChoices
				kind={kind}
				search={search}
				addressOf={addressOf}
				onSearch={() => (searched += 1)}
			/>
			<Address />
		</>,
		{ route: `/?kind=${kind}&id=1${search === null ? '' : `&q=${search}`}` }
	);
};

/** The kind's dropdown. */
const dropdown = () => screen.getByRole('combobox', { name: en.TYPING.KIND });

afterEach(async () => {
	await i18n.changeLanguage('en');
	localStorage.clear();
});

describe('TextChoices (plan 11g-3a)', () => {
	it('shows the kind of the text, in a dropdown named for screen readers', () => {
		renderRow('article');

		expect(dropdown()).toHaveValue('article');
		expect(dropdown()).toHaveDisplayValue(en.TYPING.KIND_ARTICLE);
	});

	it('lists Practice then News (owner, 11g: 1b; a dropdown, 11g-3: 1a)', () => {
		renderRow();

		expect(
			screen.getAllByRole('option').map((option) => option.textContent)
		).toEqual([en.TYPING.KIND_PRACTICE, en.TYPING.KIND_ARTICLE]);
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

		await user.selectOptions(dropdown(), en.TYPING.KIND_ARTICLE);

		await waitFor(() =>
			expect(screen.getByTestId('address')).toHaveTextContent('?kind=article')
		);
		// a new entry, so Back returns; the page's own: focus and scroll stay
		expect(screen.getByTestId('how')).toHaveTextContent('PUSH, in the page');
		expect(dropdown()).toHaveFocus();
	});

	it('lets the letters typed on the dropdown go to the text (useTypeToFocus)', () => {
		renderRow();

		// a letter would otherwise pick a kind by its first letter, and a
		// visitor starting to type would switch kinds without meaning to
		expect(dropdown()).toHaveAttribute('data-letters-to-text');
	});

	it("offers New Text, a link to the kind's address, as the page's own change", async () => {
		const user = userEvent.setup();
		renderRow('article');

		const link = screen.getByRole('link', { name: en.TYPING.NEW_TEXT });
		expect(link).toHaveAttribute('href', '/?kind=article');
		await user.click(link);

		await waitFor(() =>
			expect(screen.getByTestId('address')).toHaveTextContent('?kind=article')
		);
		expect(screen.getByTestId('how')).toHaveTextContent('PUSH, in the page');
	});

	it('shows New Text as its icon alone on a phone, its name kept', () => {
		renderRow();

		const label = screen.getByText(en.TYPING.NEW_TEXT);
		// hidden from the eye below sm (the row stays one line: owner,
		// 11g-3: 2b), always there for screen readers
		expect(label).toHaveClass('sr-only', 'sm:not-sr-only');
	});

	it('puts the kind on the left, then New Text and the gear on the right (owner, 10a)', () => {
		renderRow();

		const newText = screen.getByRole('link', { name: en.TYPING.NEW_TEXT });
		const gear = screen.getByRole('button', { name: en.TYPING.SETTINGS });
		expect(
			dropdown().compareDocumentPosition(newText) &
				Node.DOCUMENT_POSITION_FOLLOWING
		).toBeTruthy();
		expect(
			newText.compareDocumentPosition(gear) & Node.DOCUMENT_POSITION_FOLLOWING
		).toBeTruthy();
		expect(gear.parentElement).toBe(newText.parentElement);
		expect(gear.parentElement).toHaveClass('ml-auto');
	});

	it('is written in French on a French page', async () => {
		await i18n.changeLanguage('fr');
		renderRow('article');

		const french = screen.getByRole('combobox', { name: fr.TYPING.KIND });
		expect(french).toHaveDisplayValue(fr.TYPING.KIND_ARTICLE);
		expect(french).toHaveAccessibleDescription(
			fr.TYPING.KIND_ARTICLE_HINT.replace('{{parentSite}}', PARENT_SITE.name)
		);
		expect(
			screen.getByRole('link', { name: fr.TYPING.NEW_TEXT })
		).toBeInTheDocument();
	});

	it('keeps the search when the kind changes: it searches the kind shown (owner, 11g-3b: 3a)', async () => {
		const user = userEvent.setup();
		renderRow('article', 'cat');

		await user.selectOptions(dropdown(), en.TYPING.KIND_PRACTICE);

		await waitFor(() =>
			expect(screen.getByTestId('address')).toHaveTextContent(
				'?kind=practice&q=cat'
			)
		);
	});
});

describe('TextChoices, the search (plan 11g-3b)', () => {
	/**
	 * The phone's 🔍 button, which opens the field: the one that says
	 * whether it's open. (jsdom draws no CSS, so the field's own search
	 * button is there too; a browser only ever shows one of them.)
	 */
	const openButton = () =>
		screen
			.getAllByRole('button', { name: en.TYPING.SEARCH })
			.find((button) => button.hasAttribute('aria-expanded'))!;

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

	it('searches with its button too', async () => {
		const user = userEvent.setup();
		renderRow();

		await user.type(field(), 'cat');
		const submit = screen
			.getAllByRole('button', { name: en.TYPING.SEARCH })
			.find((button) => button.getAttribute('type') === 'submit')!;
		await user.click(submit);

		await waitFor(() =>
			expect(screen.getByTestId('address')).toHaveTextContent(
				'?kind=practice&q=cat'
			)
		);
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
		// the kind, New Text and the gear make room while it's open
		expect(dropdown().parentElement).toHaveClass('max-md:hidden');
		expect(
			screen.getByRole('link', { name: en.TYPING.NEW_TEXT }).parentElement
		).toHaveClass('max-md:hidden');

		await user.click(
			screen.getByRole('button', { name: en.TYPING.SEARCH_CLOSE })
		);

		expect(screen.getByRole('search')).toHaveClass('max-md:hidden');
		await waitFor(() => expect(openButton()).toHaveFocus());
	});

	it('keeps the search with New Text', () => {
		renderRow('article', 'cat');

		expect(
			screen.getByRole('link', { name: en.TYPING.NEW_TEXT })
		).toHaveAttribute('href', '/?kind=article&q=cat');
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
