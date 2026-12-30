import { describe, expect, it } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import { useStableText } from '@/hooks/useStableText';
import type { TypingContent } from '@/hooks/useTypingContent';
import type { TextSegment } from '@/types/typingTypes';

/**
 * A ready text.
 *
 * @param text - Its one paragraph.
 * @returns The content, its segments a new array.
 */
const ready = (text: string): TypingContent => ({
	status: 'ready',
	segments: [{ text, breakAfter: 'end' }] as TextSegment[],
	texts: [],
	next: { type: 'practice' },
});

const ENGLISH = ready('The cat.');
const FRENCH = ready('Le chat.');

/** What each render gave, in order. */
let shown: TypingContent[] = [];

interface ProbeProps {
	content: TypingContent;
	identity: string;
	finished: boolean;
}

/**
 * Calls the hook and keeps what it gives.
 *
 * @param props - Its arguments.
 * @returns Nothing on screen.
 */
function Probe({ content, identity, finished }: ProbeProps) {
	shown.push(useStableText(content, identity, finished));
	return null;
}

/**
 * Renders the probe, then gives a way to render it again.
 *
 * @param props - The first render's arguments.
 * @returns What it gave last, and how to render it with new arguments.
 */
function renderProbe(props: ProbeProps) {
	shown = [];
	const { rerender } = renderWithProviders(<Probe {...props} />);
	return {
		last: () => shown[shown.length - 1],
		again: (next: ProbeProps) => rerender(<Probe {...next} />),
	};
}

describe('useStableText', () => {
	it('gives the text it is given while the run is not finished', () => {
		const { last, again } = renderProbe({
			content: ENGLISH,
			identity: 'sample',
			finished: false,
		});
		expect(last()).toBe(ENGLISH);

		// mid-run, the language changes: the new text at once (owner, 11h: 1b)
		again({ content: FRENCH, identity: 'sample', finished: false });

		expect(last()).toBe(FRENCH);
	});

	it("keeps a finished run's text when only the language changes (owner, 11h: 2a)", () => {
		const { last, again } = renderProbe({
			content: ENGLISH,
			identity: 'sample',
			finished: false,
		});
		again({ content: ENGLISH, identity: 'sample', finished: true });

		again({ content: FRENCH, identity: 'sample', finished: true });
		expect(last()).toBe(ENGLISH);

		// the new language's article still loading: the results stay too
		again({
			content: { status: 'loading' },
			identity: 'sample',
			finished: true,
		});
		expect(last()).toBe(ENGLISH);
	});

	it('gives the new text once the run starts again (Restart)', () => {
		const { last, again } = renderProbe({
			content: ENGLISH,
			identity: 'sample',
			finished: true,
		});
		again({ content: FRENCH, identity: 'sample', finished: true });

		again({ content: FRENCH, identity: 'sample', finished: false });

		expect(last()).toBe(FRENCH);
	});

	it('gives a new text at once for another text (Next, another count)', () => {
		const { last, again } = renderProbe({
			content: ENGLISH,
			identity: 'article A from 1',
			finished: true,
		});

		again({ content: FRENCH, identity: 'article A from 2', finished: true });

		expect(last()).toBe(FRENCH);
	});

	it('keeps the finished text when the language comes back, the same arrays', () => {
		const { last, again } = renderProbe({
			content: ENGLISH,
			identity: 'sample',
			finished: true,
		});
		again({ content: FRENCH, identity: 'sample', finished: true });

		// back in English, the text made again (new arrays): still the one shown
		again({ content: ready('The cat.'), identity: 'sample', finished: true });

		expect(last()).toBe(ENGLISH);
	});

	it("lets the same text's newer Next through once finished: a work's next passage, found after the text came (12.5c)", () => {
		const passage = ready('The cat wakes first.');
		const random = { ...passage, next: { type: 'prose', id: null } } as const;
		const inOrder = {
			...passage,
			next: { type: 'prose', id: 'b8c9d0e1-f2a3-4b4c-9d5e-6f7a8b9c0d1e' },
		} as const;
		const { last, again } = renderProbe({
			content: random,
			identity: 'passage',
			finished: false,
		});
		// the work's list comes mid-run, then the run finishes
		again({ content: inOrder, identity: 'passage', finished: false });
		again({ content: inOrder, identity: 'passage', finished: true });

		expect(last()).toBe(inOrder);

		// or only after the finish
		const late = renderProbe({
			content: random,
			identity: 'passage',
			finished: false,
		});
		late.again({ content: random, identity: 'passage', finished: true });
		late.again({ content: inOrder, identity: 'passage', finished: true });

		expect(late.last()).toBe(inOrder);
	});
});
