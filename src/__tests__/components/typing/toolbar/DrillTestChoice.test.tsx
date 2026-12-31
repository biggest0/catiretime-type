import { screen, waitFor } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { useLocation, useNavigationType } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import DrillTestChoice from '@/components/typing/toolbar/DrillTestChoice';
import i18n from '@/i18n/config';
import en from '@/i18n/en/common.json';
import fr from '@/i18n/fr/common.json';
import { isInPageNavigation } from '@/utils/a11y/inPageNavigation';
import {
	type DrillTest,
	drillQuery,
	type SeededTest,
} from '@/utils/typing/typingQuery';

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
 * Renders the test's dropdown for lesson 7, and the address.
 *
 * @param test - The test shown, or `null` for the lesson as written.
 * @returns Testing Library's result.
 */
const renderChoice = (test: SeededTest | null = null) =>
	renderWithProviders(
		<>
			<DrillTestChoice
				test={test}
				addressOf={(next: DrillTest | null) => ({
					search: drillQuery('7', next),
				})}
			/>
			<Address />
		</>,
		{ route: drillQuery('7', test) }
	);

/** The test's dropdown: base-ui's Select trigger, a button. */
const dropdown = () => screen.getByRole('combobox', { name: en.TYPING.TEST });

/**
 * A count of chunks as the dropdown names it.
 *
 * @param count - The chunks.
 * @returns E.g. `'25 chunks'`.
 */
const chunks = (count: number) =>
	en.TYPING.TEST_CHUNKS_other.replace('{{count}}', String(count));

/**
 * Chooses a test as a pointer does: opens the list, then clicks it.
 *
 * @param user - The test's user.
 * @param name - Its name in the list.
 */
async function chooseTest(user: UserEvent, name: string) {
	await user.click(dropdown());
	await user.click(await screen.findByRole('option', { name }));
}

afterEach(async () => {
	await i18n.changeLanguage('en');
	localStorage.clear();
});

describe('DrillTestChoice (plan 12.5f)', () => {
	it('shows As written for the lesson as written, and the chunks for a random test (owner, 12.5f: 1a)', () => {
		const { unmount } = renderChoice();
		expect(dropdown()).toHaveTextContent(en.TYPING.TEST_WRITTEN);
		expect(dropdown().tagName).toBe('BUTTON');
		unmount();

		renderChoice({ length: { type: 'chunks', count: 25 }, seed: 5 });
		expect(dropdown()).toHaveTextContent(chunks(25));
	});

	it('lists As written, then 10, 25, 50 and 100 chunks, each with what it is', async () => {
		const user = userEvent.setup();
		renderChoice();

		await user.click(dropdown());

		const options = await screen.findAllByRole('option');
		expect(options).toHaveLength(5);
		expect(options[0]).toHaveAccessibleName(en.TYPING.TEST_WRITTEN);
		expect(options[0]).toHaveAccessibleDescription(en.TYPING.TEST_WRITTEN_HINT);
		expect(options[0]).toHaveAttribute('aria-selected', 'true');
		expect(options.slice(1).map((option) => option.textContent)).toEqual(
			[10, 25, 50, 100].map(
				(count) => `${chunks(count)}${en.TYPING.TEST_CHUNKS_HINT}`
			)
		);
		expect(options[2]).toHaveAccessibleName(chunks(25));
		expect(options[2]).toHaveAccessibleDescription(en.TYPING.TEST_CHUNKS_HINT);
	});

	it("goes to the test chosen, its seed left to pick, as the page's own change, focus kept", async () => {
		const user = userEvent.setup();
		renderChoice();

		await chooseTest(user, chunks(50));

		await waitFor(() =>
			expect(screen.getByTestId('address')).toHaveTextContent(
				'?kind=drill&id=7&chunks=50'
			)
		);
		expect(screen.getByTestId('how')).toHaveTextContent('PUSH, in the page');
		await waitFor(() => expect(dropdown()).toHaveFocus());
	});

	it("leaves a new length's seed to pick too, not the test's own", async () => {
		const user = userEvent.setup();
		renderChoice({ length: { type: 'chunks', count: 25 }, seed: 5 });

		await chooseTest(user, chunks(50));

		await waitFor(() =>
			expect(screen.getByTestId('address')).toHaveTextContent(
				/^\?kind=drill&id=7&chunks=50$/
			)
		);
	});

	it('goes back to the lesson as written with As written', async () => {
		const user = userEvent.setup();
		renderChoice({ length: { type: 'chunks', count: 25 }, seed: 5 });

		await chooseTest(user, en.TYPING.TEST_WRITTEN);

		await waitFor(() =>
			expect(screen.getByTestId('address')).toHaveTextContent(
				/^\?kind=drill&id=7$/
			)
		);
	});

	it('lets the letters and digits typed on it go to the text, choosing nothing (useTypeToFocus)', async () => {
		const user = userEvent.setup();
		renderChoice();

		// a digit: each count starts with its number, so base-ui's
		// closed-trigger typeahead would choose one by it
		expect(dropdown()).toHaveAttribute('data-letters-to-text');
		dropdown().focus();
		await user.keyboard('5a');

		expect(screen.getByTestId('address')).toHaveTextContent(
			/^\?kind=drill&id=7$/
		);
		expect(dropdown()).toHaveTextContent(en.TYPING.TEST_WRITTEN);
	});

	it('shows As written for a timed test, typed as written until 12.5g', () => {
		renderChoice({ length: { type: 'time', seconds: 30 }, seed: 5 });

		expect(dropdown()).toHaveTextContent(en.TYPING.TEST_WRITTEN);
	});

	it('is written in French on a French page', async () => {
		await i18n.changeLanguage('fr');
		renderChoice({ length: { type: 'chunks', count: 25 }, seed: 5 });

		expect(
			screen.getByRole('combobox', { name: fr.TYPING.TEST })
		).toHaveTextContent(fr.TYPING.TEST_CHUNKS_other.replace('{{count}}', '25'));
	});
});
