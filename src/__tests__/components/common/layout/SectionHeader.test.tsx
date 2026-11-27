import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import { SectionHeader } from '@/components/common/layout/SectionHeader';

describe('SectionHeader', () => {
	it('is a level-2 heading by default, capitalised by CSS as the style says', () => {
		renderWithProviders(<SectionHeader title="Account" />);

		// the page holds the real text; label-case shows it in capitals in
		// Classic, as written in Modern (e2e/styles.spec.ts checks both)
		const heading = screen.getByRole('heading', { level: 2, name: 'Account' });
		expect(heading).toHaveClass('label-case');
	});

	it('is the page heading with as="h1"', () => {
		renderWithProviders(<SectionHeader title="Account" as="h1" />);

		expect(
			screen.getByRole('heading', { level: 1, name: 'Account' })
		).toBeInTheDocument();
	});
});
