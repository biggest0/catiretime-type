/**
 * Picks a text not seen yet in this tab, at random (plan 11g; owner: a
 * bare address opens "a random one you haven't seen"). Once every one has
 * been seen, any but the last shown, so the same text never comes twice in
 * a row.
 *
 * @param ids - Every text's id.
 * @param seen - The ids this tab has shown, oldest first.
 * @param random - A number from 0 up to 1 (`Math.random`; tests give
 *   their own).
 * @returns One of `ids`, e.g. `7`.
 */
export function pickUnseen<Id>(
	ids: readonly Id[],
	seen: readonly Id[],
	random: () => number = Math.random
): Id {
	const fresh = ids.filter((id) => !seen.includes(id));
	// every one seen: any but the last shown (all of them, with only one)
	const last = seen[seen.length - 1];
	const others = ids.filter((id) => id !== last);
	const pool = fresh.length > 0 ? fresh : others.length > 0 ? others : ids;

	return pool[Math.floor(random() * pool.length)];
}

/**
 * The seen texts once one more has been shown (plan 11g): added after the
 * others, or left where it was when seen before (a reload). Once every
 * text has been seen, the round starts again with this one alone, so
 * `pickUnseen` then picks among all the others.
 *
 * @param seen - The ids shown so far, oldest first.
 * @param id - The one shown now.
 * @param total - How many texts there are.
 * @returns A new list, e.g. `[3, 1, 7]`.
 */
export function addSeen<Id>(seen: readonly Id[], id: Id, total: number): Id[] {
	if (seen.includes(id)) return [...seen];

	const next = [...seen, id];
	return next.length >= total ? [id] : next;
}

/**
 * The most article ids the backend reads from a request's `exclude`
 * (handoff §20, `MAX_EXCLUDED_IDS`), and so the most a tab remembers.
 */
export const MAX_EXCLUDED = 100;

/**
 * Controls which previously seen articles are excluded when requesting
 * random articles (plan 11g-2). Matches the exclusion levels in `pickUnseen`.
 *
 * - 0: Exclude all previously seen articles.
 * - 1: Exclude only the most recently seen article to prevent consecutive
 *   repeats.
 * - 2: Allow all previously seen articles.
 *
 * Articles in the current run are always excluded, regardless of level.
 */
export type ExcludeLevel = 0 | 1 | 2;

/**
 * The articles a request for random ones leaves out (plan 11g-2): the
 * run's own, then those this tab has shown, the latest first, as far as
 * `level` says, each once. No more than the backend reads, the run's and
 * the latest kept.
 *
 * @param listed - The run's own articles (the address's).
 * @param seen - The articles this tab has shown, oldest first.
 * @param level - How many of the seen ones.
 * @returns The ids, e.g. `['A', 'S3', 'S2', 'S1']`.
 */
export function randomExclude(
	listed: readonly string[],
	seen: readonly string[],
	level: ExcludeLevel
): string[] {
	const shown =
		level === 0 ? [...seen].reverse() : level === 1 ? seen.slice(-1) : [];
	return [...new Set([...listed, ...shown])].slice(0, MAX_EXCLUDED);
}

/**
 * The level to ask at once the backend has no article left at this one
 * (its `NO_MATCH`; plan 11g-2): the next one that leaves out fewer, or
 * `null` when none does (no other article exists: the run is typed as it
 * is).
 *
 * @param listed - The run's own articles.
 * @param seen - The articles this tab has shown, oldest first.
 * @param level - The level the backend had none left at.
 * @returns The next level, e.g. `1`, or `null`.
 */
export function nextExcludeLevel(
	listed: readonly string[],
	seen: readonly string[],
	level: ExcludeLevel
): ExcludeLevel | null {
	const leftOut = randomExclude(listed, seen, level).length;
	const later = ([1, 2] as const).filter((next) => next > level);
	return (
		later.find((next) => randomExclude(listed, seen, next).length < leftOut) ??
		null
	);
}

/**
 * A kind's seen texts once some more have been shown (plan 11g-2: a run's
 * articles; 12.5b: a quote): added after the others (moved there when
 * seen before, so they're the latest), only the latest `MAX_EXCLUDED`
 * kept, as many as a request can leave out.
 *
 * @param seen - The kind's texts shown so far, oldest first.
 * @param ids - The texts shown now, e.g. a run's articles.
 * @returns A new list, e.g. `['S1', 'A', 'B']`.
 */
export function addSeenIds(
	seen: readonly string[],
	ids: readonly string[]
): string[] {
	const others = seen.filter((id) => !ids.includes(id));
	return [...others, ...ids].slice(-MAX_EXCLUDED);
}
