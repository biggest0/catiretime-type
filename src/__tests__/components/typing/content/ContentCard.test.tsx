import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useLocation } from 'react-router-dom';
import { describe, expect, it } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import { ContentCard } from '@/components/typing/content/ContentCard';
import {
	IN_PAGE_NAVIGATION,
	isInPageNavigation,
} from '@/utils/a11y/inPageNavigation';

/** A card as Browse draws one. */
function renderCard(summary?: string) {
	return renderWithProviders(
		<ContentCard
			title="Cat Wins Election"
			details="Politics · Mar 27, 2026"
			summary={summary}
			to="/?kind=article&id=a1"
			actionLabel="Type This"
			actionName="Type This: Cat Wins Election"
		/>
	);
}

describe('ContentCard', () => {
	it('is an article headed by its title, under the section heading', () => {
		renderCard('A landslide.');

		expect(screen.getByRole('article')).toBeInTheDocument();
		expect(
			screen.getByRole('heading', { level: 3, name: 'Cat Wins Election' })
		).toBeInTheDocument();
		expect(screen.getByText('Politics · Mar 27, 2026')).toBeInTheDocument();
		expect(screen.getByText('A landslide.')).toBeInTheDocument();
	});

	it('opens the text from its Type This link, named for its article (owner, 11f: 3b)', () => {
		renderCard();

		const link = screen.getByRole('link', {
			name: 'Type This: Cat Wins Election',
		});
		expect(link).toHaveAttribute('href', '/?kind=article&id=a1');
		// the words on screen are in its name (WCAG 2.5.3)
		expect(link).toHaveTextContent('Type This');
		// a link drawn as the outline button
		expect(link).toHaveClass('border-border');
	});

	it('leaves out the summary when there is none', () => {
		const { container } = renderCard();

		expect(container.querySelectorAll('p')).toHaveLength(1);
	});

	it("carries a state with its link, for one that stays in the page (a work's passages, plan 12.5i-2)", async () => {
		const user = userEvent.setup();
		/**
		 * Shows whether the address was reached as the page's own change.
		 *
		 * @returns The word.
		 */
		function Where() {
			const location = useLocation();
			return (
				<span data-testid="where">
					{isInPageNavigation(location.state) ? 'in the page' : 'another page'}
				</span>
			);
		}
		renderWithProviders(
			<>
				<ContentCard
					title="Notes from the Third Floor"
					details="Mara Quill · 1911"
					summary="2 passages"
					to={{ search: '?section=prose&work=w1' }}
					actionLabel="See the Passages"
					actionName="See the Passages: Notes from the Third Floor"
					actionState={IN_PAGE_NAVIGATION}
				/>
				<Where />
			</>
		);

		await user.click(
			screen.getByRole('link', {
				name: 'See the Passages: Notes from the Third Floor',
			})
		);

		expect(screen.getByTestId('where')).toHaveTextContent('in the page');
	});
});
