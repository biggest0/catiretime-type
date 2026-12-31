import { screen, waitFor } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { useLocation, useNavigationType } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import DrillChunksChoice from '@/components/typing/toolbar/DrillChunksChoice';
import i18n from '@/i18n/config';
import en from '@/i18n/en/common.json';
import fr from '@/i18n/fr/common.json';
import { isInPageNavigation } from '@/utils/a11y/inPageNavigation';
import {
	type DrillLength,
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
 * @param onChoose - Told what was chosen, if anything listens.
 * @returns Testing Library's result.
 */
const renderChoice = (
	test: SeededTest | null = null,
	onChoose?: (length: DrillLength | null) => void
) =>
	renderWithProviders(
		<>
			<DrillChunksChoice
				test={test}
				onChoose={onChoose}
				addressOf={(next: DrillTest | null) => ({
					search: drillQuery('7', next),
				})}
			/>
			<Address />
		</>,
		{ route: drillQuery('7', test) }
	);

/** The test's dropdown: base-ui's Select trigger, a button. */
const dropdown = () => screen.getByRole('combobox', { name: en.TYPING.CHUNKS });

/**
 * A count of chunks as the dropdown names it.
 *
 * @param count - The chunks.
 * @returns E.g. `'25 chunks'`.
 */
const chunks = (count: number) =>
	en.TYPING.CHUNKS_RANDOM_other.replace('{{count}}', String(count));

/**
 * A timed test's length as the dropdown names it (12.5g).
 *
 * @param count - The seconds.
 * @returns E.g. `'30 seconds'`.
 */
const seconds = (count: number) =>
	en.TYPING.CHUNKS_SECONDS_other.replace('{{count}}', String(count));

/**
 * Chooses a test as a pointer does: opens the list, then clicks it.
 *
 * @param user - The test's user.
 * @param name - Its name in the list.
 */
async function chooseChunks(user: UserEvent, name: string) {
	await user.click(dropdown());
	await user.click(await screen.findByRole('option', { name }));
}

afterEach(async () => {
	await i18n.changeLanguage('en');
	localStorage.clear();
});

describe('DrillChunksChoice (plan 12.5f)', () => {
	it('shows As written for the lesson as written, and the chunks for a random test (owner, 12.5f: 1a)', () => {
		const { unmount } = renderChoice();
		expect(dropdown()).toHaveTextContent(en.TYPING.CHUNKS_AS_WRITTEN);
		expect(dropdown().tagName).toBe('BUTTON');
		unmount();

		renderChoice({ length: { type: 'chunks', count: 25 }, seed: 5 });
		expect(dropdown()).toHaveTextContent(chunks(25));
	});

	it('lists As written, then 10, 25, 50 and 100 chunks, then 15, 30, 60 and 120 seconds, each with what it is (12.5g)', async () => {
		const user = userEvent.setup();
		renderChoice();

		await user.click(dropdown());

		const options = await screen.findAllByRole('option');
		expect(options).toHaveLength(9);
		expect(options.slice(5).map((option) => option.textContent)).toEqual(
			[15, 30, 60, 120].map(
				(count) => `${seconds(count)}${en.TYPING.CHUNKS_SECONDS_HINT}`
			)
		);
		expect(options[6]).toHaveAccessibleName(seconds(30));
		expect(options[0]).toHaveAccessibleName(en.TYPING.CHUNKS_AS_WRITTEN);
		expect(options[0]).toHaveAccessibleDescription(
			en.TYPING.CHUNKS_AS_WRITTEN_HINT
		);
		expect(options[0]).toHaveAttribute('aria-selected', 'true');
		expect(options.slice(1, 5).map((option) => option.textContent)).toEqual(
			[10, 25, 50, 100].map(
				(count) => `${chunks(count)}${en.TYPING.CHUNKS_RANDOM_HINT}`
			)
		);
		expect(options[2]).toHaveAccessibleName(chunks(25));
		expect(options[2]).toHaveAccessibleDescription(
			en.TYPING.CHUNKS_RANDOM_HINT
		);
	});

	it("goes to the test chosen, its seed left to pick, as the page's own change, focus kept", async () => {
		const user = userEvent.setup();
		renderChoice();

		await chooseChunks(user, chunks(50));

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

		await chooseChunks(user, chunks(50));

		await waitFor(() =>
			expect(screen.getByTestId('address')).toHaveTextContent(
				/^\?kind=drill&id=7&chunks=50$/
			)
		);
	});

	it('goes back to the lesson as written with As written', async () => {
		const user = userEvent.setup();
		renderChoice({ length: { type: 'chunks', count: 25 }, seed: 5 });

		await chooseChunks(user, en.TYPING.CHUNKS_AS_WRITTEN);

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
		expect(dropdown()).toHaveTextContent(en.TYPING.CHUNKS_AS_WRITTEN);
	});

	it('shows the seconds for a timed test, and goes to one chosen, its seed left to pick (owner, 12.5g)', async () => {
		const user = userEvent.setup();
		renderChoice({ length: { type: 'time', seconds: 30 }, seed: 5 });
		expect(dropdown()).toHaveTextContent(seconds(30));

		await chooseChunks(user, seconds(120));

		await waitFor(() =>
			expect(screen.getByTestId('address')).toHaveTextContent(
				/^\?kind=drill&id=7&time=120$/
			)
		);
	});

	it('is written in French on a French page', async () => {
		await i18n.changeLanguage('fr');
		renderChoice({ length: { type: 'chunks', count: 25 }, seed: 5 });

		expect(
			screen.getByRole('combobox', { name: fr.TYPING.CHUNKS })
		).toHaveTextContent(
			fr.TYPING.CHUNKS_RANDOM_other.replace('{{count}}', '25')
		);
	});

	it('tells the page what was chosen, so it is remembered (owner, 12.5h: 2a)', async () => {
		const user = userEvent.setup();
		const chosen: (DrillLength | null)[] = [];
		renderChoice({ length: { type: 'chunks', count: 25 }, seed: 5 }, (length) =>
			chosen.push(length)
		);

		await chooseChunks(user, seconds(60));
		await chooseChunks(user, en.TYPING.CHUNKS_AS_WRITTEN);

		expect(chosen).toEqual([{ type: 'time', seconds: 60 }, null]);
	});
});
