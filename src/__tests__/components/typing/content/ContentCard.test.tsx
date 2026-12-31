import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useLocation } from 'react-router-dom';
import { describe, expect, it } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import { CARD_CLASSES } from '@/components/typing/content/cardClasses';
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

describe('ContentCard', () => {
	it('is an article headed by its title, under the section heading', () => {
		renderCard('A landslide.');

		expect(screen.getByRole('article')).toBeInTheDocument();
		const heading = screen.getByRole('heading', {
			level: 3,
			name: 'Cat Wins Election',
		});
		// nothing after it on its line without a note
		expect(heading.nextElementSibling).toBeNull();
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
		// a link drawn as the outline button, with room above it
		expect(link).toHaveClass('border-border', CARD_CLASSES.action);
		expect(screen.getAllByRole('link')).toHaveLength(1);
	});

	it("puts a short note on the title's line, right after it, outside the heading (a work's count, plan 12.5i-2b)", () => {
		renderWithProviders(
			<ContentCard
				title="Notes from the Third Floor"
				titleAside="3 passages"
				details="Mara Quill · 1911"
				to="/?kind=prose&id=p1"
				actionLabel="Type This"
				actionName="Type This: Notes from the Third Floor"
			/>
		);

		const heading = screen.getByRole('heading', {
			level: 3,
			name: 'Notes from the Third Floor',
		});
		const aside = screen.getByText('3 passages');
		expect(heading.nextElementSibling).toBe(aside);
		// one line, on the title's baseline, wrapping under a long title
		expect(heading.parentElement).toHaveClass(
			'flex',
			'flex-wrap',
			'items-baseline'
		);
		// the small line's look
		expect(aside).toHaveClass('text-sm', 'text-muted-foreground');
	});

	it('leaves out the summary when there is none', () => {
		const { container } = renderCard();

		expect(container.querySelectorAll('p')).toHaveLength(1);
	});

	it("carries a state with its link, for one that stays in the page (a work's passages, plan 12.5i-2)", async () => {
		const user = userEvent.setup();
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

	it("makes its title a link when given one, its state with it, underlined on hover (a work's passages, plan 12.5i-2c)", async () => {
		const user = userEvent.setup();
		renderWithProviders(
			<>
				<ContentCard
					title="Notes from the Third Floor"
					titleLink={{
						to: { search: '?section=prose&work=w1' },
						state: IN_PAGE_NAVIGATION,
					}}
					details="Mara Quill · 1911"
					to="/?kind=prose&id=p1"
					actionLabel="Type This"
					actionName="Type This: Notes from the Third Floor"
				/>
				<Where />
			</>
		);

		const heading = screen.getByRole('heading', {
			level: 3,
			name: 'Notes from the Third Floor',
		});
		const link = within(heading).getByRole('link', {
			name: 'Notes from the Third Floor',
		});
		expect(link).toHaveAttribute('href', '/?section=prose&work=w1');
		// the title's look at rest, its line on hover
		expect(link).toHaveClass('hover:underline');
		expect(link).not.toHaveClass('underline');

		await user.click(link);
		expect(screen.getByTestId('where')).toHaveTextContent('in the page');
	});

	it("shows a body of its own in the summary's place, with its look and room (a passage that opens, plan 12.5i-2c)", () => {
		renderWithProviders(
			<ContentCard
				title="Notes from the Third Floor"
				details="Mara Quill · 1911"
				body={<p>The cat woke first.</p>}
				to="/?kind=prose&id=p1"
				actionLabel="Type This"
				actionName="Type This: Notes from the Third Floor"
			/>
		);

		const body = screen.getByText('The cat woke first.').parentElement;
		expect(body).toHaveClass(CARD_CLASSES.bodyGap, CARD_CLASSES.body);
		// the title is text without a link
		expect(screen.getAllByRole('link')).toHaveLength(1);
	});
});
