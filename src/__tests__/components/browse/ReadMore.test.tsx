import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import { ReadMore } from '@/components/browse/ReadMore';
import en from '@/i18n/en/common.json';

// A text the card already holds whole, as a drill lesson's (plan 12.5i-3);
// a passage's, asked for when opened, is PassageText's (its own tests).

/** A lesson's three paragraphs, original letter groups. */
const PARAGRAPHS = ['ei ie eie', 'kik ded kide', 'ide kei die'];

beforeEach(() => {
	// jsdom doesn't scroll: closing keeps the button in view
	Object.defineProperty(Element.prototype, 'scrollIntoView', {
		value: vi.fn(),
		configurable: true,
		writable: true,
	});
});

afterEach(() => {
	delete (Element.prototype as Partial<Element>).scrollIntoView;
});

describe('ReadMore (plan 12.5i-3: the passages’ Read More, shared)', () => {
	it('shows what it has shut, and opens to every paragraph it was given', async () => {
		const user = userEvent.setup();
		const onOpen = vi.fn();
		renderWithProviders(
			<ReadMore
				shut={PARAGRAPHS[0]}
				more
				paragraphs={PARAGRAPHS}
				name="7. E and I"
				onOpen={onOpen}
			/>
		);

		expect(screen.getByText(PARAGRAPHS[0])).toBeInTheDocument();
		expect(screen.queryByText(PARAGRAPHS[2])).toBeNull();
		const toggle = screen.getByRole('button', {
			name: en.PAGES.BROWSE.READ_MORE_NAMED.replace('{{title}}', '7. E and I'),
		});

		await user.click(toggle);
		for (const paragraph of PARAGRAPHS) {
			expect(screen.getByText(paragraph)).toBeInTheDocument();
		}
		expect(toggle).toHaveAttribute('aria-expanded', 'true');
		expect(onOpen).toHaveBeenCalledTimes(1);

		// closed and opened again: told once
		await user.click(toggle);
		await user.click(toggle);
		expect(onOpen).toHaveBeenCalledTimes(1);
	});

	it('offers nothing to open when there is no more', () => {
		renderWithProviders(
			<ReadMore
				shut="a+s d=f j+k"
				more={false}
				paragraphs={['a+s d=f j+k']}
				name="22. Plus and equals"
			/>
		);

		expect(screen.getByText('a+s d=f j+k')).toBeInTheDocument();
		expect(screen.queryByRole('button')).toBeNull();
	});
});
