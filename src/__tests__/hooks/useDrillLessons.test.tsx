import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import { DRILL_LESSONS } from '@/constants/drillLessons';
import { useDrillLessons } from '@/hooks/useDrillLessons';
import i18n from '@/i18n/config';
import type { DrillDTO } from '@/types/drillDto';

/** The backend's two lessons, in its order, each title in both languages. */
const BACKEND: (Omit<DrillDTO, 'title'> & {
	title: { en: string; fr: string };
})[] = [
	{
		_id: 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d',
		title: { en: 'Round brackets', fr: 'Parenthèses' },
		keys: 'asdfjkl;()',
		new_keys: '()',
		paragraphs: ['(a) (s) (df) (jk)', 'a(s) d(f) (l;)'],
	},
	{
		_id: 'b2c3d4e5-f6a7-4b8c-9d0e-1f2a3b4c5d6e',
		title: { en: 'Plus and equals', fr: 'Plus et égal' },
		keys: 'asdfjkl;+=',
		new_keys: '+=',
		paragraphs: ['a+s d=f j+k'],
	},
];

/**
 * Replaces fetch with the backend's drills route: its two lessons, titled
 * in the language asked, or a failure.
 *
 * @param status - The answer's status: 200 by default.
 * @returns The requests' addresses, in order.
 */
function serveDrills(status = 200): URL[] {
	const asked: URL[] = [];
	vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
		const request = input instanceof Request ? input : new Request(input);
		const url = new URL(request.url);
		asked.push(url);
		const lang = url.searchParams.get('lang') === 'fr' ? 'fr' : 'en';
		const body =
			status === 200
				? {
						drills: BACKEND.map((lesson, index) => ({
							...lesson,
							title: lesson.title[lang],
							position: index + 1,
						})),
					}
				: { error: 'Server error', code: 'INTERNAL_ERROR' };
		return new Response(JSON.stringify(body), {
			status,
			headers: { 'Content-Type': 'application/json' },
		});
	});
	return asked;
}

/**
 * Calls the hook and shows what it gives: each lesson's id and title, the
 * two lists' state, and a button for its retry.
 *
 * @param props.wanted - Whether Drills is shown.
 * @returns The probe.
 */
function Probe({ wanted }: { wanted: boolean }) {
	const { lessons, builtIn, backend, retry } = useDrillLessons(wanted);
	return (
		<>
			<span data-testid="ids">
				{JSON.stringify(lessons.map(({ id }) => id))}
			</span>
			<span data-testid="titles">
				{JSON.stringify(lessons.map(({ title }) => title))}
			</span>
			<span data-testid="state">{`${builtIn} ${backend}`}</span>
			<span data-testid="lessons">{JSON.stringify(lessons)}</span>
			<button type="button" onClick={retry}>
				Retry
			</button>
		</>
	);
}

/** What the probe shows, read back. */
const read = (part: 'ids' | 'titles' | 'lessons') =>
	JSON.parse(screen.getByTestId(part).textContent!);

/** The two lists' state, e.g. `'ready loading'`. */
const state = () => screen.getByTestId('state').textContent;

/** The twenty's ids: their numbers. */
const BUILT_IN_IDS = DRILL_LESSONS.map(({ id }) => String(id));

afterEach(async () => {
	vi.restoreAllMocks();
	await i18n.changeLanguage('en');
	localStorage.clear();
});

describe('useDrillLessons (plan 12.5e)', () => {
	it('asks the backend nothing while Drills is not shown', async () => {
		const asked = serveDrills();
		renderWithProviders(<Probe wanted={false} />);

		await act(async () => {});
		expect(asked).toEqual([]);
	});

	it("lists the twenty built in, by number, then the backend's, in its order", async () => {
		const asked = serveDrills();
		renderWithProviders(<Probe wanted />);

		await waitFor(() => expect(state()).toBe('ready ready'));
		expect(read('ids')).toEqual([
			...BUILT_IN_IDS,
			BACKEND[0]._id,
			BACKEND[1]._id,
		]);
		expect(read('titles').slice(0, 2)).toEqual([
			DRILL_LESSONS[0].title.en,
			DRILL_LESSONS[1].title.en,
		]);
		expect(read('titles').slice(20)).toEqual([
			'Round brackets',
			'Plus and equals',
		]);
		// once, in the page's language
		expect(asked).toHaveLength(1);
		expect(asked[0].pathname).toBe('/api/typing/drills');
		expect(asked[0].searchParams.get('lang')).toBe('en');
	});

	it('gives every lesson one shape: its id, title, keys, new keys and text as written', async () => {
		serveDrills();
		renderWithProviders(<Probe wanted />);

		await waitFor(() => expect(state()).toBe('ready ready'));
		const lessons = read('lessons');
		const seventh = DRILL_LESSONS[6];
		expect(lessons[6]).toEqual({
			id: '7',
			title: seventh.title.en,
			keys: seventh.keys,
			newKeys: seventh.newKeys,
			paragraphs: seventh.paragraphs,
		});
		expect(lessons[21]).toEqual({
			id: BACKEND[1]._id,
			title: 'Plus and equals',
			keys: BACKEND[1].keys,
			newKeys: BACKEND[1].new_keys,
			paragraphs: BACKEND[1].paragraphs,
		});
	});

	it('titles them in French on a French page, asking the backend in French', async () => {
		const asked = serveDrills();
		await i18n.changeLanguage('fr');
		renderWithProviders(<Probe wanted />);

		await waitFor(() => expect(state()).toBe('ready ready'));
		expect(read('titles')[0]).toBe(DRILL_LESSONS[0].title.fr);
		expect(read('titles')[20]).toBe('Parenthèses');
		expect(asked.at(-1)!.searchParams.get('lang')).toBe('fr');
	});

	it("keeps the twenty when the backend's list fails, and asks again on retry", async () => {
		const user = userEvent.setup();
		const asked = serveDrills(500);
		renderWithProviders(<Probe wanted />);

		await waitFor(() => expect(state()).toBe('ready failed'));
		expect(read('ids')).toEqual(BUILT_IN_IDS);

		vi.restoreAllMocks();
		serveDrills();
		await user.click(screen.getByRole('button', { name: 'Retry' }));

		await waitFor(() => expect(state()).toBe('ready ready'));
		expect(read('ids')).toHaveLength(22);
		expect(asked).toHaveLength(1);
	});
});
