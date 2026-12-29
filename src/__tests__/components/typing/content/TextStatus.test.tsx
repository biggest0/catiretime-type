import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import { TextStatus } from '@/components/typing/content/TextStatus';
import {
	TEXT_SIZE,
	WINDOW_HEIGHT,
} from '@/components/typing/surface/surfaceText';

describe('TextStatus', () => {
	it('says its message in a status line, which screen readers hear as it changes', () => {
		renderWithProviders(
			<TextStatus display={{ visibleLines: 3, fontSize: 'md' }}>
				Loading the article...
			</TextStatus>
		);

		expect(screen.getByRole('status')).toHaveTextContent(
			'Loading the article...'
		);
	});

	it.each([
		[3, 'md'],
		[5, 'xl'],
	] as const)(
		'is as tall as the text window, at %i lines and size %s',
		(visibleLines, fontSize) => {
			renderWithProviders(
				<TextStatus display={{ visibleLines, fontSize }}>Loading</TextStatus>
			);

			// the window's own classes, so `lh` is the same line as the text's
			expect(screen.getByRole('status')).toHaveClass(
				WINDOW_HEIGHT[visibleLines],
				TEXT_SIZE[fontSize],
				'leading-relaxed'
			);
		}
	);

	it('keeps room, hidden, for what the run draws under the text', () => {
		const { container } = renderWithProviders(
			<TextStatus display={{ visibleLines: 3, fontSize: 'md' }}>
				Loading
			</TextStatus>
		);

		const room = container.querySelectorAll('[data-room]');
		expect([...room].map((part) => part.getAttribute('data-room'))).toEqual([
			// the credit is above the text since 0.7.1 (the row's line)
			'progress',
			'length',
			'restart',
		]);
		for (const part of room) {
			expect(part).toHaveAttribute('aria-hidden', 'true');
			expect(part).toBeEmptyDOMElement();
		}
	});
});
