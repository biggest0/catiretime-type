import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import { SectionErrorMessage } from '@/components/common/feedback/SectionErrorMessage';
import en from '@/i18n/en/common.json';

describe('SectionErrorMessage', () => {
	it("says what failed, in the caller's words", () => {
		renderWithProviders(
			<SectionErrorMessage message="The cats are asleep." onRetry={vi.fn()} />
		);

		expect(screen.getByText('The cats are asleep.')).toBeInTheDocument();
	});

	it('asks again, once, from its Try Again button', async () => {
		const user = userEvent.setup();
		const onRetry = vi.fn();
		renderWithProviders(
			<SectionErrorMessage message="The cats are asleep." onRetry={onRetry} />
		);

		await user.click(screen.getByRole('button', { name: en.COMMON.RETRY }));

		expect(onRetry).toHaveBeenCalledTimes(1);
	});
});
