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
 * Each kind's address, as the home page gives them (simplified).
 *
 * @param kind - The kind.
 * @returns Its address.
 */
const addressOf = (kind: ShownKind) => ({ search: `?kind=${kind}` });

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
 * @returns Testing Library's result.
 */
const renderRow = (kind: ShownKind = 'practice') =>
	renderWithProviders(
		<>
			<TextChoices kind={kind} addressOf={addressOf} />
			<Address />
		</>,
		{ route: `/?kind=${kind}&id=1` }
	);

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
});
