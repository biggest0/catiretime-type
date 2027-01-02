import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useLocation, useNavigationType } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import TestLengthChoices from '@/components/typing/toolbar/TestLengthChoices';
import i18n from '@/i18n/config';
import en from '@/i18n/en/common.json';
import fr from '@/i18n/fr/common.json';
import { isInPageNavigation } from '@/utils/a11y/inPageNavigation';
import type { DrillLength, PracticeLength } from '@/utils/typing/typingQuery';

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
 * @param length - The test's length, or `null` for the lesson as written.
 * @returns Its address.
 */
const addressOf = (length: DrillLength | null) => ({
	search:
		length === null
			? '?kind=drill&id=7'
			: length.type === 'chunks'
				? `?kind=drill&id=7&chunks=${length.count}`
				: `?kind=drill&id=7&time=${length.seconds}`,
});

/**
 * Renders a drill's choices for a lesson typed as written or as a test.
 *
 * @param length - The test's length, or `null` for the lesson as written.
 * @returns What was chosen, as the page is told.
 */
function renderChoices(length: DrillLength | null) {
	const onChoose = vi.fn();
	renderWithProviders(
		<>
			<TestLengthChoices
				count="chunks"
				length={length}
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

describe("TestLengthChoices, a drill's (owner, 12.13: Chunks, then Seconds; 12.13c-2: As written folded into the lesson)", () => {
	it('shows the lesson as written as Chunks and Seconds closed with their names alone, no As written box (owner, 12.13c-2)', () => {
		renderChoices(null);

		expect(
			within(group(en.TYPING.CHUNKS)).getByRole('button')
		).toHaveAccessibleName(en.TYPING.CHUNKS);
		expect(
			within(group(en.TYPING.SECONDS)).getByRole('button')
		).toHaveAccessibleName(en.TYPING.SECONDS);
		// the two groups' buttons only
		expect(screen.getAllByRole('button')).toHaveLength(2);
	});

	it('shows a test of 25 chunks in Chunks, one chosen across the two: Seconds its name alone', async () => {
		renderChoices({ type: 'chunks', count: 25 });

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
		renderChoices({ type: 'time', seconds: 30 });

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

	it('goes to a timed test of the seconds picked, from a test of chunks', async () => {
		const onChoose = renderChoices({ type: 'chunks', count: 25 });

		await pick(en.TYPING.SECONDS, '15');

		expect(onChoose).toHaveBeenCalledWith({ type: 'time', seconds: 15 });
		expect(screen.getByTestId('address')).toHaveTextContent(
			'?kind=drill&id=7&time=15'
		);
	});

	it('turns the count on off when it is pressed again: the lesson as written (owner, 12.13c-2)', async () => {
		const onChoose = renderChoices({ type: 'chunks', count: 25 });

		await pick(en.TYPING.CHUNKS, '25');

		expect(onChoose).toHaveBeenCalledWith(null);
		expect(screen.getByTestId('address')).toHaveTextContent(
			/^\?kind=drill&id=7$/
		);
		expect(screen.getByTestId('how')).toHaveTextContent('PUSH, in the page');
	});

	it('turns the seconds on off the same way', async () => {
		const onChoose = renderChoices({ type: 'time', seconds: 30 });

		await pick(en.TYPING.SECONDS, '30');

		expect(onChoose).toHaveBeenCalledWith(null);
		expect(screen.getByTestId('address')).toHaveTextContent(
			/^\?kind=drill&id=7$/
		);
	});

	it('is named in French on a French page', async () => {
		await i18n.changeLanguage('fr');

		renderChoices(null);

		expect(group(fr.TYPING.CHUNKS)).toBeInTheDocument();
		expect(group(fr.TYPING.SECONDS)).toBeInTheDocument();
	});
});

describe("TestLengthChoices, Practice's (owner, 12.13e: Words and Seconds)", () => {
	/**
	 * Renders Practice's choices for text 7, whole or as a test.
	 *
	 * @param length - The test's length, or `null` for the whole text.
	 */
	function renderPractice(length: PracticeLength | null) {
		renderWithProviders(
			<>
				<TestLengthChoices
					count="words"
					length={length}
					addressOf={(picked) => ({
						search:
							picked === null
								? '?kind=practice&id=7'
								: picked.type === 'words'
									? `?kind=practice&id=7&words=${picked.count}`
									: `?kind=practice&id=7&time=${picked.seconds}`,
					})}
				/>
				<Address />
			</>,
			{ route: '/?kind=practice&id=7' }
		);
	}

	it('names its count group Words, offering 10 to 100, and goes to the words picked', async () => {
		renderPractice(null);

		expect(
			within(group(en.TYPING.WORDS_CHOICE)).getByRole('button')
		).toHaveAccessibleName(en.TYPING.WORDS_CHOICE);
		await pick(en.TYPING.WORDS_CHOICE, '25');

		expect(screen.getByTestId('address')).toHaveTextContent(
			'?kind=practice&id=7&words=25'
		);
	});

	it('shows a test of 50 words, and turns it off when pressed again', async () => {
		renderPractice({ type: 'words', count: 50 });

		expect(
			within(group(en.TYPING.WORDS_CHOICE)).getByRole('button')
		).toHaveAccessibleName(`${en.TYPING.WORDS_CHOICE} 50`);
		await pick(en.TYPING.WORDS_CHOICE, '50');

		expect(screen.getByTestId('address')).toHaveTextContent(
			/^\?kind=practice&id=7$/
		);
	});

	it('is named in French on a French page', async () => {
		await i18n.changeLanguage('fr');

		renderPractice(null);

		expect(group(fr.TYPING.WORDS_CHOICE)).toBeInTheDocument();
	});
});
