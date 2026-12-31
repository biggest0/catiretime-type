import { describe, expect, it } from 'vitest';

import type { TypingSetting } from '@/types/localStorageTypes';
import { getAppSetting } from '@/utils/storage/localStorageUtils';
import { rememberedFields, rememberedTest } from '@/utils/typing/drillSetting';

/**
 * The typing settings with the drill's three set.
 *
 * @param drill - The drill fields to set.
 * @returns The settings.
 */
const typingWith = (
	drill: Pick<TypingSetting, 'drillMode' | 'drillChunks' | 'drillSeconds'>
): TypingSetting => ({ ...getAppSetting().typing, ...drill });

describe('rememberedTest (plan 12.5h)', () => {
	it('gives no test for a lesson last typed as written', () => {
		expect(
			rememberedTest(
				typingWith({ drillMode: 'written', drillChunks: 50, drillSeconds: 60 })
			)
		).toBeNull();
	});

	it('gives the last length of the kind last chosen, its seed to pick', () => {
		expect(
			rememberedTest(
				typingWith({ drillMode: 'chunks', drillChunks: 50, drillSeconds: 60 })
			)
		).toEqual({ length: { type: 'chunks', count: 50 }, seed: null });
		expect(
			rememberedTest(
				typingWith({ drillMode: 'time', drillChunks: 50, drillSeconds: 60 })
			)
		).toEqual({ length: { type: 'time', seconds: 60 }, seed: null });
	});
});

describe('rememberedFields (plan 12.5h)', () => {
	it("saves the choice's kind and its length, the other kind's length left as it is", () => {
		expect(rememberedFields(null)).toEqual({ drillMode: 'written' });
		expect(rememberedFields({ type: 'chunks', count: 100 })).toEqual({
			drillMode: 'chunks',
			drillChunks: 100,
		});
		expect(rememberedFields({ type: 'time', seconds: 15 })).toEqual({
			drillMode: 'time',
			drillSeconds: 15,
		});
	});
});
