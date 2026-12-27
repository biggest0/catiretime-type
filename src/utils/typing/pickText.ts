/**
 * Picks a text not seen yet in this tab, at random (plan 11g; owner: a
 * bare address opens "a random one you haven't seen"). Once every one has
 * been seen, any but the last shown, so the same text never comes twice in
 * a row.
 *
 * @param ids - Every text's id.
 * @param seen - The ids this tab has shown, oldest first.
 * @param random - A number from 0 up to 1 (`Math.random`; tests give their own).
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
