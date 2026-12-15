import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { fakeSession } from '@/__tests__/helpers/fakeSession';
import { NAV_SECTIONS } from '@/constants/navigation';
import { PAGE_ROUTES } from '@/constants/routes';
import { useNavSections } from '@/hooks/useNavSections';

vi.mock('@/hooks/useAuth');
const session = fakeSession();

beforeEach(() => session.reset());

/**
 * The paths of the sections the hook gives.
 *
 * @param sections - What `useNavSections()` returned.
 * @returns Their paths, in order.
 */
const pathsOf = (sections: readonly { path: string }[]) =>
	sections.map(({ path }) => path);

describe('useNavSections', () => {
	it('leaves out the sections for signed-in visitors when signed out', () => {
		const { result } = renderHook(() => useNavSections());

		expect(pathsOf(result.current)).toEqual([
			PAGE_ROUTES.HOME,
			PAGE_ROUTES.BROWSE,
		]);
	});

	it('gives every section, in order, once signed in (plan 7.2e)', () => {
		session.signIn();

		const { result } = renderHook(() => useNavSections());

		expect(result.current).toEqual(NAV_SECTIONS);
		expect(pathsOf(result.current)).toContain(PAGE_ROUTES.STATS);
	});

	it('follows a sign-in and a sign-out while shown', () => {
		const { result } = renderHook(() => useNavSections());

		act(() => session.signIn());
		expect(pathsOf(result.current)).toContain(PAGE_ROUTES.STATS);

		act(() => session.set({ user: null }));
		expect(pathsOf(result.current)).not.toContain(PAGE_ROUTES.STATS);
	});
});
