import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import { PassageText } from '@/components/browse/PassageText';
import i18n from '@/i18n/config';
import en from '@/i18n/en/common.json';
import fr from '@/i18n/fr/common.json';
import type { PassageDetailDTO } from '@/types/passageDto';
import type { PassageInfo } from '@/types/passageTypes';

// Fixtures: original lines by made-up authors (plan §5.4).

/** A prose passage as a list gives it, its excerpt cut ("…": handoff §22). */
const PROSE: PassageInfo = {
	id: 'd1e2f3a4-b5c6-4d7e-8f9a-0b1c2d3e4f5a',
	workId: 'f1e2d3c4-b5a6-4978-8a6b-5c4d3e2f1a0b',
	workTitle: 'Notes from the Third Floor',
	author: 'Mara Quill',
	form: 'prose',
	lang: 'en',
	title: 'The First Morning',
	position: 1,
	excerpt: 'The cat woke first, as it always did, and sat by the…',
	lengthBand: 'short',
};

/** The same passage whole, as the by-id route sends it. */
const PROSE_DETAIL: PassageDetailDTO = {
	_id: PROSE.id,
	work_id: PROSE.workId,
	work_title: PROSE.workTitle,
	author: PROSE.author,
	form: 'prose',
	lang: 'en',
	title: 'The First Morning',
	position: 1,
	length: 'short',
	paragraphs: [
		'The cat woke first, as it always did, and sat by the kettle.',
		'Nobody on the third floor had ever seen it sleep.',
	],
};

/** A poem, its two stanzas' lines joined by line breaks. */
const POEM_DETAIL: PassageDetailDTO = {
	...PROSE_DETAIL,
	_id: 'c9d0e1f2-a3b4-4c5d-8e6f-7a8b9c0d1e2f',
	form: 'poem',
	title: 'The Kettle',
	paragraphs: [
		'The kettle sings at six,\nThe cat replies.',
		'And no one asks\nWhich one began.',
	],
};

/**
 * Replaces fetch: the passage route by id, as the backend answers it.
 *
 * @param answer - `'ok'`, `'fail'` (a 500 for the first request only) or
 *   `'hold'` (it never answers).
 * @returns The requests' paths, in order.
 */
function servePassages(answer: 'ok' | 'fail' | 'hold' = 'ok'): string[] {
	const asked: string[] = [];
	vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
		const request = input instanceof Request ? input : new Request(input);
		const { pathname } = new URL(request.url);
		asked.push(pathname);
		if (answer === 'hold') return new Promise<Response>(() => {});
		if (answer === 'fail' && asked.length === 1) {
			return new Response(JSON.stringify({ error: 'Internal server error' }), {
				status: 500,
				headers: { 'Content-Type': 'application/json' },
			});
		}
		const detail = [PROSE_DETAIL, POEM_DETAIL].find(
			({ _id }) => pathname === `/api/typing/passages/${_id}`
		);
		return new Response(JSON.stringify(detail), {
			status: detail ? 200 : 404,
			headers: { 'Content-Type': 'application/json' },
		});
	});
	return asked;
}

/**
 * A toggle's name, as the file writes it.
 *
 * @param form - The string, with `{{title}}` in it.
 * @param title - The text's name.
 * @returns The name.
 */
const named = (form: string, title: string) => form.replace('{{title}}', title);

beforeEach(() => {
	// jsdom doesn't scroll: closing keeps the button in view
	Object.defineProperty(Element.prototype, 'scrollIntoView', {
		value: vi.fn(),
		configurable: true,
		writable: true,
	});
});

afterEach(async () => {
	delete (Element.prototype as Partial<Element>).scrollIntoView;
	vi.restoreAllMocks();
	await i18n.changeLanguage('en');
});

describe('PassageText (plan 12.5i-2c; owner: 1a, 2a, 3 "Read more", 4a)', () => {
	it('shows a whole excerpt as it is, with nothing to open', () => {
		const asked = servePassages();
		renderWithProviders(
			<PassageText
				passage={{ ...PROSE, excerpt: 'The cat woke first.' }}
				name="Notes from the Third Floor"
			/>
		);

		expect(screen.getByText('The cat woke first.')).toBeInTheDocument();
		expect(screen.queryByRole('button')).toBeNull();
		expect(asked).toHaveLength(0);
	});

	it('offers Read More under a cut excerpt, asking for nothing until it is pressed', () => {
		const asked = servePassages();
		renderWithProviders(
			<PassageText passage={PROSE} name="Notes from the Third Floor" />
		);

		expect(screen.getByText(PROSE.excerpt)).toBeInTheDocument();
		const toggle = screen.getByRole('button', {
			name: named(
				en.PAGES.BROWSE.READ_MORE_NAMED,
				'Notes from the Third Floor'
			),
		});
		expect(toggle).toHaveTextContent(en.PAGES.BROWSE.READ_MORE);
		expect(toggle).toHaveAttribute('aria-expanded', 'false');
		expect(asked).toHaveLength(0);
	});

	it('opens to the whole text in its place, then closes back to the excerpt, asking once', async () => {
		const user = userEvent.setup();
		const asked = servePassages();
		renderWithProviders(
			<PassageText passage={PROSE} name="Notes from the Third Floor" />
		);
		const toggle = screen.getByRole('button');

		await user.click(toggle);

		expect(
			await screen.findByText(PROSE_DETAIL.paragraphs[0])
		).toBeInTheDocument();
		expect(screen.getByText(PROSE_DETAIL.paragraphs[1])).toBeInTheDocument();
		expect(screen.queryByText(PROSE.excerpt)).toBeNull();
		expect(asked).toEqual([`/api/typing/passages/${PROSE.id}`]);
		// the same button, now to close it, naming what it controls
		expect(toggle).toHaveAttribute('aria-expanded', 'true');
		expect(toggle).toHaveAccessibleName(
			named(en.PAGES.BROWSE.SHOW_LESS_NAMED, 'Notes from the Third Floor')
		);
		expect(toggle).toHaveTextContent(en.PAGES.BROWSE.SHOW_LESS);
		const text = document.getElementById(toggle.getAttribute('aria-controls')!);
		expect(text).toContainElement(screen.getByText(PROSE_DETAIL.paragraphs[1]));
		expect(toggle).toHaveFocus();

		await user.click(toggle);
		expect(screen.getByText(PROSE.excerpt)).toBeInTheDocument();
		expect(toggle).toHaveAttribute('aria-expanded', 'false');

		// open again: the text kept, nothing asked
		await user.click(toggle);
		expect(screen.getByText(PROSE_DETAIL.paragraphs[0])).toBeInTheDocument();
		expect(asked).toHaveLength(1);
	});

	it('keeps a poem line by line, each stanza its own paragraph', async () => {
		const user = userEvent.setup();
		servePassages();
		renderWithProviders(
			<PassageText
				passage={{ ...PROSE, id: POEM_DETAIL._id, form: 'poem' }}
				name="The Kettle"
			/>
		);

		await user.click(screen.getByRole('button'));

		const stanza = await screen.findByText(/^The kettle sings at six,/);
		expect(stanza.textContent).toBe(POEM_DETAIL.paragraphs[0]);
		// its line breaks drawn as lines
		expect(stanza).toHaveClass('whitespace-pre-line');
		expect(stanza.parentElement!.children).toHaveLength(2);
	});

	it('says the text is loading while it is on its way', async () => {
		const user = userEvent.setup();
		servePassages('hold');
		renderWithProviders(
			<PassageText passage={PROSE} name="Notes from the Third Floor" />
		);

		await user.click(screen.getByRole('button'));

		expect(await screen.findByRole('status')).toHaveTextContent(
			en.PAGES.BROWSE.TEXT_LOADING
		);
		// the excerpt meanwhile
		expect(screen.getByText(PROSE.excerpt)).toBeInTheDocument();
	});

	it('offers Try Again when the text failed to load', async () => {
		const user = userEvent.setup();
		const asked = servePassages('fail');
		renderWithProviders(
			<PassageText passage={PROSE} name="Notes from the Third Floor" />
		);

		await user.click(screen.getByRole('button', { name: /^Read More/ }));
		expect(await screen.findByText(en.COMMON.LOAD_ERROR)).toBeInTheDocument();
		await user.click(screen.getByRole('button', { name: en.COMMON.RETRY }));

		expect(
			await screen.findByText(PROSE_DETAIL.paragraphs[0])
		).toBeInTheDocument();
		expect(asked).toHaveLength(2);
	});

	it('writes its button in French on a French page', async () => {
		await i18n.changeLanguage('fr');
		servePassages();
		renderWithProviders(
			<PassageText passage={PROSE} name="Notes du troisième étage" />
		);

		const toggle = screen
			.getByText(fr.PAGES.BROWSE.READ_MORE)
			.closest('button');
		expect(toggle).toHaveAttribute(
			'aria-label',
			named(fr.PAGES.BROWSE.READ_MORE_NAMED, 'Notes du troisième étage')
		);
	});
});
