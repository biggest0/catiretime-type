import type { TypingSetting } from '@/types/localStorageTypes';
import type { DrillLength, DrillTest } from '@/utils/typing/typingQuery';

/**
 * The test Drills opens with (plan 12.5h; owner: 1a): the one last chosen,
 * from the saved typing settings, its seed to pick (`useChosenText`); none
 * for a lesson last typed as written (the default).
 *
 * @param typing - The saved typing settings.
 * @returns The test, e.g. `{ length: { type: 'time', seconds: 30 }, seed:
 *   null }`, or `null` for the lesson as written.
 */
export function rememberedTest(typing: TypingSetting): DrillTest | null {
	switch (typing.drillMode) {
		case 'chunks':
			return {
				length: { type: 'chunks', count: typing.drillChunks },
				seed: null,
			};
		case 'time':
			return {
				length: { type: 'time', seconds: typing.drillSeconds },
				seed: null,
			};
		default:
			return null;
	}
}

/**
 * What a choice in Drills' dropdown saves (plan 12.5h; owner: 2a, on a
 * choice, never from an address): its kind, and its length, the other
 * kind's last length left as it is (so going back to it gives that one).
 *
 * @param length - The test's length chosen, or `null` for the lesson as
 *   written.
 * @returns The typing fields to save (`updateTyping`).
 */
export function rememberedFields(
	length: DrillLength | null
): Partial<TypingSetting> {
	if (length === null) return { drillMode: 'written' };
	return length.type === 'chunks'
		? { drillMode: 'chunks', drillChunks: length.count }
		: { drillMode: 'time', drillSeconds: length.seconds };
}
