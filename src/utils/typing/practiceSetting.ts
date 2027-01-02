import type { TypingSetting } from '@/types/localStorageTypes';
import type { PracticeLength } from '@/utils/typing/typingQuery';

/**
 * The test Practice opens with (12.13f; owner: "Remember it, as Drills"):
 * the one last picked in its toolbar, from the saved typing settings; none
 * for Practice last typed whole (the default). The home page and Practice
 * chosen from another kind open with it (`HomePage`); an address naming a
 * text, a shared link's, is typed as it names it (as Drills', 12.5h: 2a).
 *
 * @param typing - The saved typing settings.
 * @returns The length, e.g. `{ type: 'time', seconds: 30 }`, or `null` for
 *   the whole text.
 */
export function rememberedPracticeLength(
	typing: TypingSetting
): PracticeLength | null {
	switch (typing.practiceMode) {
		case 'words':
			return { type: 'words', count: typing.practiceWords };
		case 'time':
			return { type: 'time', seconds: typing.practiceSeconds };
		default:
			return null;
	}
}

/**
 * What a pick in Practice's toolbar saves (12.13f, as a drill's:
 * `rememberedFields`): its kind and its length, the other kind's last
 * length left as it is; the length turned off saves the whole text.
 *
 * @param length - The length picked, or `null` for the whole text.
 * @returns The typing fields to save (`updateTyping`).
 */
export function rememberedPracticeFields(
	length: PracticeLength | null
): Partial<TypingSetting> {
	if (length === null) return { practiceMode: 'whole' };
	return length.type === 'words'
		? { practiceMode: 'words', practiceWords: length.count }
		: { practiceMode: 'time', practiceSeconds: length.seconds };
}
