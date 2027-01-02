import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useLocation, useNavigationType } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import DrillLengthChoices from '@/components/typing/toolbar/DrillLengthChoices';
import i18n from '@/i18n/config';
import en from '@/i18n/en/common.json';
import fr from '@/i18n/fr/common.json';
import { isInPageNavigation } from '@/utils/a11y/inPageNavigation';
import type { DrillTest, SeededTest } from '@/utils/typing/typingQuery';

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
 * Each test's address, as the home page gives it (simplified).
 *
 * @param test - The test, or `null` for the lesson as written.
 * @returns Its address.
 */
const addressOf = (test: DrillTest | null) => ({
	search:
		test === null
			? '?kind=drill&id=7'
			: test.length.type === 'chunks'
				? `?kind=drill&id=7&chunks=${test.length.count}`
				: `?kind=drill&id=7&time=${test.length.seconds}`,
});

/**
 * Renders the choices for a lesson typed as written or as a test.
 *
 * @param test - The test shown, or `null` for the lesson as written.
 * @returns What was chosen, as the page is told.
 */
function renderChoices(test: SeededTest | null) {
	const onChoose = vi.fn();
	renderWithProviders(
		<>
			<DrillLengthChoices
				test={test}
				addressOf={addressOf}
				onChoose={onChoose}
			/>
			<Address />
		</>,
		{ route: '/?kind=drill&id=7' }
	);
	return onChoose;
}

/** The group of a test's lengths, by its name. */
const group = (name: string) => screen.getByRole('group', { name });

/** As written's button. */
const asWritten = (name = en.TYPING.CHUNKS_AS_WRITTEN) =>
	screen.getByRole('button', { name });

/**
 * Picks a length in a group: opened, then the length.
 *
 * @param name - The group's name.
 * @param length - The length's label.
 */
async function pick(name: string, length: string) {
	const choice = group(name);
	await userEvent.click(
		within(choice).getByRole('button', { expanded: false })
	);
	await userEvent.click(within(choice).getByRole('button', { name: length }));
}

afterEach(async () => {
	await i18n.changeLanguage('en');
});

describe('DrillLengthChoices (owner, 12.13: "An As written button first", then Chunks, then Seconds)', () => {
	it('presses As written for the lesson as written, Chunks and Seconds closed with their names alone', () => {
		renderChoices(null);

		expect(asWritten()).toHaveAttribute('aria-pressed', 'true');
		expect(asWritten()).toHaveClass('current-item');
		expect(
			within(group(en.TYPING.CHUNKS)).getByRole('button')
		).toHaveAccessibleName(en.TYPING.CHUNKS);
		expect(
			within(group(en.TYPING.SECONDS)).getByRole('button')
		).toHaveAccessibleName(en.TYPING.SECONDS);
	});

	it('shows a test of 25 chunks in Chunks, one chosen across the three: As written not pressed, Seconds its name alone', async () => {
		renderChoices({ length: { type: 'chunks', count: 25 }, seed: 5 });

		expect(asWritten()).toHaveAttribute('aria-pressed', 'false');
		expect(asWritten()).not.toHaveClass('current-item');
		const chunks = within(group(en.TYPING.CHUNKS)).getByRole('button');
		expect(chunks).toHaveAccessibleName(`${en.TYPING.CHUNKS} 25`);
		expect(
			within(group(en.TYPING.SECONDS)).getByRole('button')
		).toHaveAccessibleName(en.TYPING.SECONDS);

		await userEvent.click(chunks);
		const options = within(group(en.TYPING.CHUNKS))
			.getAllByRole('button')
			.filter((button) => button.hasAttribute('aria-pressed'));
		expect(options.map((button) => button.textContent)).toEqual([
			'10',
			'25',
			'50',
			'100',
		]);
		expect(options[1]).toHaveAttribute('aria-pressed', 'true');
	});

	it('shows a timed test of 30 seconds in Seconds, offering 15 to 120', async () => {
		renderChoices({ length: { type: 'time', seconds: 30 }, seed: 5 });

		const seconds = within(group(en.TYPING.SECONDS)).getByRole('button');
		expect(seconds).toHaveAccessibleName(`${en.TYPING.SECONDS} 30`);
		await userEvent.click(seconds);
		expect(
			within(group(en.TYPING.SECONDS))
				.getAllByRole('button')
				.filter((button) => button.hasAttribute('aria-pressed'))
				.map((button) => button.textContent)
		).toEqual(['15', '30', '60', '120']);
	});

	it("goes to a test of the count picked, its seed to pick, as the page's own change, and tells the page (12.5h: remembered)", async () => {
		const onChoose = renderChoices(null);

		await pick(en.TYPING.CHUNKS, '50');

		expect(onChoose).toHaveBeenCalledWith({ type: 'chunks', count: 50 });
		expect(screen.getByTestId('address')).toHaveTextContent(
			'?kind=drill&id=7&chunks=50'
		);
		expect(screen.getByTestId('how')).toHaveTextContent('PUSH, in the page');
	});

	it('goes to a timed test of the seconds picked', async () => {
		const onChoose = renderChoices({
			length: { type: 'chunks', count: 25 },
			seed: 5,
		});

		await pick(en.TYPING.SECONDS, '15');

		expect(onChoose).toHaveBeenCalledWith({ type: 'time', seconds: 15 });
		expect(screen.getByTestId('address')).toHaveTextContent(
			'?kind=drill&id=7&time=15'
		);
	});

	it('goes back to the lesson as written with As written', async () => {
		const onChoose = renderChoices({
			length: { type: 'time', seconds: 30 },
			seed: 5,
		});

		await userEvent.click(asWritten());

		expect(onChoose).toHaveBeenCalledWith(null);
		expect(screen.getByTestId('address')).toHaveTextContent(
			/^\?kind=drill&id=7$/
		);
		expect(screen.getByTestId('how')).toHaveTextContent('PUSH, in the page');
	});

	it('does nothing for the one already chosen: As written as written, 25 on a test of 25', async () => {
		const written = renderChoices(null);
		await userEvent.click(asWritten());
		expect(written).not.toHaveBeenCalled();
		expect(screen.getByTestId('how')).toHaveTextContent('POP');
	});

	it('does nothing for the count already chosen', async () => {
		const onChoose = renderChoices({
			length: { type: 'chunks', count: 25 },
			seed: 5,
		});

		await pick(en.TYPING.CHUNKS, '25');

		expect(onChoose).not.toHaveBeenCalled();
		expect(screen.getByTestId('how')).toHaveTextContent('POP');
	});

	it("draws As written as the other boxes: 36 px at least, the dropdown's colour", () => {
		renderChoices(null);

		expect(asWritten().parentElement).toHaveClass('bg-muted', 'min-h-9');
		expect(asWritten()).toHaveClass('text-foreground');
	});

	it('is named in French on a French page', async () => {
		await i18n.changeLanguage('fr');

		renderChoices(null);

		expect(asWritten(fr.TYPING.CHUNKS_AS_WRITTEN)).toBeInTheDocument();
		expect(group(fr.TYPING.CHUNKS)).toBeInTheDocument();
		expect(group(fr.TYPING.SECONDS)).toBeInTheDocument();
	});
});
