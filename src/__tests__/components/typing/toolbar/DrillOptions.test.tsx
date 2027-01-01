import { screen, waitFor } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { useLocation, useNavigationType } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import DrillOptions from '@/components/typing/toolbar/DrillOptions';
import i18n from '@/i18n/config';
import en from '@/i18n/en/common.json';
import fr from '@/i18n/fr/common.json';
import type { DrillLesson } from '@/types/drillTypes';
import { isInPageNavigation } from '@/utils/a11y/inPageNavigation';

/** Three lessons, in the list's order: two numbered, one by UUID. */
const LESSONS: DrillLesson[] = [
	{
		id: '1',
		title: 'Resting keys',
		keys: 'asdfjkl;',
		newKeys: 'asdfjkl;',
		paragraphs: ['a s d f'],
	},
	{
		id: '2',
		title: 'The reach up',
		keys: 'asdfjkl;ei',
		newKeys: 'ei',
		paragraphs: ['e i ei'],
	},
	{
		id: 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d',
		title: 'Round brackets',
		keys: 'asdfjkl;()',
		newKeys: '()',
		paragraphs: ['(a) (s)'],
	},
];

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
 * Renders the lesson's dropdown, and the address.
 *
 * @param lesson - The lesson shown, or `null`.
 * @param lessons - The lessons listed.
 * @returns Testing Library's result.
 */
const renderOptions = (
	lesson: string | null = '2',
	lessons: readonly DrillLesson[] = LESSONS
) =>
	renderWithProviders(
		<>
			<DrillOptions
				lessons={lessons}
				lesson={lesson}
				addressOf={(id) => ({ search: `?kind=drill&id=${id}` })}
			/>
			<Address />
		</>,
		{ route: `/?kind=drill&id=${lesson ?? ''}` }
	);

/** The lesson's dropdown: base-ui's Select trigger, a button. */
const dropdown = () => screen.getByRole('combobox', { name: en.TYPING.LESSON });

/**
 * Chooses a lesson as a pointer does: opens the list, then clicks it.
 *
 * @param user - The test's user.
 * @param name - The lesson's name in the list.
 */
async function chooseLesson(user: UserEvent, name: string) {
	await user.click(dropdown());
	await user.click(await screen.findByRole('option', { name }));
}

afterEach(async () => {
	await i18n.changeLanguage('en');
	localStorage.clear();
});

describe('DrillOptions (plan 12.5e)', () => {
	it('shows the lesson by its number and title, in a dropdown named Lesson (owner, 12.5e: 1a)', () => {
		renderOptions('2');

		expect(dropdown()).toHaveTextContent('2. The reach up');
		expect(dropdown().tagName).toBe('BUTTON');
	});

	it('lists every lesson in order, numbered from 1, the one shown chosen', async () => {
		const user = userEvent.setup();
		renderOptions('2');

		await user.click(dropdown());

		const options = await screen.findAllByRole('option');
		expect(options.map((option) => option.textContent)).toEqual([
			'1. Resting keys',
			'2. The reach up',
			'3. Round brackets',
		]);
		expect(options[1]).toHaveAttribute('aria-selected', 'true');
	});

	it("goes to the lesson chosen, as the page's own change, focus kept on the dropdown", async () => {
		const user = userEvent.setup();
		renderOptions('2');

		await chooseLesson(user, '3. Round brackets');

		await waitFor(() =>
			expect(screen.getByTestId('address')).toHaveTextContent(
				`?kind=drill&id=${LESSONS[2].id}`
			)
		);
		// a new entry, so Back returns; the page's own: focus and scroll stay
		expect(screen.getByTestId('how')).toHaveTextContent('PUSH, in the page');
		await waitFor(() => expect(dropdown()).toHaveFocus());
	});

	it('lets the letters typed on it go to the text, choosing nothing (useTypeToFocus)', async () => {
		const user = userEvent.setup();
		renderOptions('1');

		expect(dropdown()).toHaveAttribute('data-letters-to-text');
		dropdown().focus();
		// a digit: each lesson's name starts with its number, so base-ui's
		// closed-trigger typeahead would choose lesson 3 by it
		await user.keyboard('3');

		expect(screen.getByTestId('address')).toHaveTextContent('?kind=drill&id=1');
		expect(dropdown()).toHaveTextContent('1. Resting keys');
	});

	it('says Lesson for a lesson not listed (its list on its way, or failed), and is closed with none listed', () => {
		renderOptions('a9b8c7d6-e5f4-4a3b-8c2d-1e0f9a8b7c6d');
		expect(dropdown()).toHaveTextContent(en.TYPING.LESSON);

		renderOptions('1', []);
		const empty = screen.getAllByRole('combobox', {
			name: en.TYPING.LESSON,
		})[1];
		expect(empty).toHaveTextContent(en.TYPING.LESSON);
		expect(empty).toHaveAttribute('data-disabled');
	});

	it('is written in French on a French page', async () => {
		await i18n.changeLanguage('fr');
		renderOptions('2');

		expect(
			screen.getByRole('combobox', { name: fr.TYPING.LESSON })
		).toHaveTextContent('2. The reach up');
	});
});
