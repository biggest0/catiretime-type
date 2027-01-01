/**
 * A source of random numbers from 0 up to 1, as `Math.random` is: each
 * call gives the next one.
 */
export type Random = () => number;

/**
 * Random numbers from a seed (plan 12.4b): the same seed gives the same
 * numbers on every device and every visit, so a seed in an address gives
 * the same random test (12.4c). mulberry32, a small 32-bit generator that
 * repeats only after 2³² numbers (its state steps by an odd number, so it
 * reaches every value once). Not for anything secret: anyone can work the
 * numbers out from the seed, which is all a typing test needs.
 *
 * @param seed - Any number; its whole part's lowest 32 bits are used.
 * @returns The numbers, one a call, e.g. `0.0117…` first for seed 7.
 */
export function seededRandom(seed: number): Random {
	let state = seed | 0;
	return () => {
		// a step of the state, then its bits mixed (mulberry32 as written)
		state = (state + 0x6d2b79f5) | 0;
		let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
		mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
		return ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32;
	};
}

/**
 * A position in a list, at random.
 *
 * @param random - Where the number comes from.
 * @param length - The list's length, 1 or more.
 * @returns A whole number from 0 up to `length`, not including it.
 */
export function randomIndex(random: Random, length: number): number {
	return Math.floor(random() * length);
}

/**
 * An item of a list, at random.
 *
 * @param random - Where the number comes from.
 * @param items - The list, not empty.
 * @returns One of them, e.g. `'e'`.
 */
export function randomItem<T>(random: Random, items: readonly T[]): T {
	return items[randomIndex(random, items.length)];
}
