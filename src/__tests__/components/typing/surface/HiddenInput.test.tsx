import { createRef } from 'react';
import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import HiddenInput from '@/components/typing/surface/HiddenInput';
import en from '@/i18n/en/common.json';

describe('HiddenInput', () => {
	it('is a text field named for screen readers', () => {
		renderWithProviders(<HiddenInput />);

		expect(
			screen.getByRole('textbox', { name: en.TYPING.INPUT_LABEL })
		).toBeInTheDocument();
	});

	it('passes its props to the textarea: the ref and the handlers', () => {
		const ref = createRef<HTMLTextAreaElement>();
		const onFocus = vi.fn();
		renderWithProviders(
			<HiddenInput ref={ref} autoComplete="off" onFocus={onFocus} />
		);
		const textarea = screen.getByRole('textbox');

		expect(ref.current).toBe(textarea);
		expect(textarea).toHaveAttribute('autocomplete', 'off');
		textarea.focus();
		expect(onFocus).toHaveBeenCalledOnce();
	});

	it('is invisible but still a Tab stop, its text 16 px (no zoom on iPhone)', () => {
		renderWithProviders(<HiddenInput />);
		const textarea = screen.getByRole('textbox');

		expect(textarea).toHaveClass('opacity-0', 'text-base');
		expect(textarea).not.toHaveAttribute('tabindex');
	});
});
