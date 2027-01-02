import { describe, expect, it } from 'vitest';

import type { TypingSetting } from '@/types/localStorageTypes';
import { getAppSetting } from '@/utils/storage/localStorageUtils';
import {
	rememberedPracticeFields,
	rememberedPracticeLength,
} from '@/utils/typing/practiceSetting';

/**
 * The typing settings with Practice's three set.
 *
 * @param practice - The Practice fields to set.
 * @returns The settings.
 */
const typingWith = (
	practice: Pick<
		TypingSetting,
		'practiceMode' | 'practiceWords' | 'practiceSeconds'
	>
): TypingSetting => ({ ...getAppSetting().typing, ...practice });

describe('rememberedPracticeLength (owner, 12.13f: "Remember it, as Drills")', () => {
	it('gives no length for Practice last typed whole', () => {
		expect(
			rememberedPracticeLength(
				typingWith({
					practiceMode: 'whole',
					practiceWords: 50,
					practiceSeconds: 60,
				})
			)
		).toBeNull();
	});

	it('gives the last length of the kind last chosen', () => {
		expect(
			rememberedPracticeLength(
				typingWith({
					practiceMode: 'words',
					practiceWords: 50,
					practiceSeconds: 60,
				})
			)
		).toEqual({ type: 'words', count: 50 });
		expect(
			rememberedPracticeLength(
				typingWith({
					practiceMode: 'time',
					practiceWords: 50,
					practiceSeconds: 60,
				})
			)
		).toEqual({ type: 'time', seconds: 60 });
	});
});

describe('rememberedPracticeFields (12.13f)', () => {
	it("saves the kind and its length, the other kind's last length left as it is", () => {
		expect(rememberedPracticeFields({ type: 'words', count: 100 })).toEqual({
			practiceMode: 'words',
			practiceWords: 100,
		});
		expect(rememberedPracticeFields({ type: 'time', seconds: 15 })).toEqual({
			practiceMode: 'time',
			practiceSeconds: 15,
		});
	});

	it('saves the whole text for none: the length turned off', () => {
		expect(rememberedPracticeFields(null)).toEqual({ practiceMode: 'whole' });
	});
});
