import { matchRoutes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';

import { ROUTE_PATTERNS, TEXT_KINDS, typePath } from '@/constants/routes';

/** An id with every character an address treats specially, and an accent. */
const AWKWARD_ID = 'a/b c?#%é';

/**
 * Reads a path back as the app's router does. `matchRoutes` decodes the
 * address first; `matchPath` alone expects it decoded already and would
 * leave `%20` in an id (tried in 7.1).
 *
 * @param path - The address to read, e.g. what `typePath()` returns.
 * @returns The run page's `kind` and `id`, or `undefined` when the address
 *   isn't a run page's.
 */
function readTypePath(path: string) {
	return matchRoutes([{ path: ROUTE_PATTERNS.TYPE }], path)?.[0].params;
}

describe('typePath', () => {
	it("builds a run page's address from the kind and the id", () => {
		expect(typePath('quote', 'abc123')).toBe('/type/quote/abc123');
	});

	it('encodes the id, so a slash or a question mark stays part of it', () => {
		expect(typePath('passage', AWKWARD_ID)).toBe(
			'/type/passage/a%2Fb%20c%3F%23%25%C3%A9'
		);
	});

	it.each(TEXT_KINDS)(
		'gives the router back the same kind and id (%s)',
		(kind) => {
			expect(readTypePath(typePath(kind, AWKWARD_ID))).toEqual({
				kind,
				id: AWKWARD_ID,
			});
		}
	);

	it('takes only the kinds in TEXT_KINDS, at compile time', () => {
		// @ts-expect-error: 'poem' isn't a kind. If the kind's type ever
		// widens to any string, this directive is unused and `npm run build`
		// fails. At run time nothing stops it: the run page checks the kind.
		expect(typePath('poem', 'x')).toBe('/type/poem/x');
	});
});
