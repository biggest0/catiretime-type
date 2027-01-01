import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import { SectionHeader } from '@/components/common/layout/SectionHeader';

describe('SectionHeader', () => {
	it('is a level-2 heading by default, in capitals by CSS in every style (owner, Type 12.5i-2c, after it)', () => {
		renderWithProviders(<SectionHeader title="Account" />);

		// the page holds the real text; CSS shows it in capitals, Modern too
		// ("lets uppercase the various page labels"; label-case, Classic's
		// capitals only, until then: e2e/styles.spec.ts checks both styles)
		const heading = screen.getByRole('heading', { level: 2, name: 'Account' });
		expect(heading).toHaveTextContent(/^Account$/);
		expect(heading).toHaveClass('uppercase');
		expect(heading).not.toHaveClass('label-case');
	});

	it('is the page heading with as="h1"', () => {
		renderWithProviders(<SectionHeader title="Account" as="h1" />);

		expect(
			screen.getByRole('heading', { level: 1, name: 'Account' })
		).toBeInTheDocument();
	});
});
