/** One translation: its dotted key path and its value. */
// eg. ['COMMON.CLOSE', 'Close']
export type Entry = [path: string, value: unknown];

/**
 * Lists every translation in a language file, walking into nested groups.
 * Used by the tests that check the files themselves (`keyParity.test.ts`,
 * `frenchPunctuation.test.ts`).
 *
 * @param obj - A translation file, or a group inside one.
 * @param prefix - The dotted path of `obj` itself; empty for a whole file.
 * @returns One entry per translation, e.g. `['COMMON.CLOSE', 'Close']`.
 */
export function leafEntries(
	obj: Record<string, unknown>,
	prefix = ''
): Entry[] {
	return Object.entries(obj).flatMap(([key, value]): Entry[] => {
		const path = prefix ? `${prefix}.${key}` : key;

		// a group such as COMMON: list the translations inside it, under its path
		if (typeof value === 'object' && value !== null) {
			return leafEntries(value as Record<string, unknown>, path);
		}

		return [[path, value]];
	});
}
