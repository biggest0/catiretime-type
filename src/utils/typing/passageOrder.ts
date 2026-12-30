import type { PassageInfo } from '@/types/passageTypes';

/**
 * The most passages a page of a work's list holds: the backend's most
 * (handoff §22: a larger `limit` is cut to 50), so one request reaches as
 * far into a work as one can.
 */
export const WORK_PAGE_SIZE = 50;

/**
 * The page of a work's list (`getPassagesPage`, `WORK_PAGE_SIZE` a page,
 * by position) that holds the passage after this one (plan 12.5c: Next,
 * owner: 2a). A work's positions are 1, 2, 3… (the backend's seed writes
 * them so), so position `n + 1` is the list's `(n + 1)`th; with a gap, the
 * page found is at or after the next one's, and Next skips ahead, never
 * back.
 *
 * @param position - The passage's place in its work, from 1.
 * @returns The page, from 1: e.g. 1 after position 49, 2 after 50.
 */
export function workPageAfter(position: number): number {
	return Math.ceil((position + 1) / WORK_PAGE_SIZE);
}

/**
 * The passage after this one in a page of its work's list (plan 12.5c):
 * the first placed after it, the list being in the work's order (the
 * backend's: by position).
 *
 * @param passages - The page of the work's list (`workPageAfter`).
 * @param position - The passage's place in its work.
 * @returns The next one's id, or `null` after the work's last (a page past
 *   its end is empty).
 */
export function nextInWork(
	passages: readonly PassageInfo[],
	position: number
): string | null {
	return passages.find((passage) => passage.position > position)?.id ?? null;
}
