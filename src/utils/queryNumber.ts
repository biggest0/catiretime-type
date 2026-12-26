/** A number in an address: 1 to 999, digits only, no leading zero. */
const QUERY_NUMBER = /^[1-9][0-9]{0,2}$/;

/**
 * Reads a counting number from an address's query (a paragraph, 11e; a
 * page of a list, 11f), so `0`, `-1`, `1.5`, `2x` or `02` are no number.
 *
 * @param value - The parameter's value (`params.get(…)`), or `null`.
 * @returns The number, or 1 when it isn't one from 1 to 999.
 */
export function readQueryNumber(value: string | null): number {
	return value !== null && QUERY_NUMBER.test(value) ? Number(value) : 1;
}
