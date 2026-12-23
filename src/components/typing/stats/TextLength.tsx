import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import type { PreparedText } from '@/types/typingTypes';
import { textLength } from '@/utils/typing/textLength';

interface TextLengthProps {
	/** The text of the run, as it's typed. */
	prepared: PreparedText;
}

/**
 * How long the text is, in a quiet line under it (plan 9.3g; owner,
 * 2026-12-22): "49 words · 261 characters", so a visitor knows before
 * starting (the window shows three lines at a time). The whole text, the
 * same during the run: how far they've got is `LiveStats`' to show. Left,
 * under the text's start (owner, 9.3g: a).
 *
 * Real text, read by screen readers (the drawn text isn't); the dot between
 * the counts isn't read out.
 *
 * @param props - The run's prepared text.
 * @returns The line.
 */
export default function TextLength({ prepared }: TextLengthProps) {
	const { t } = useTranslation();
	// counted once per text: it changes only with a new run's text
	const { words, characters } = useMemo(() => textLength(prepared), [prepared]);

	return (
		<p className="mt-4 text-sm text-muted-foreground">
			{t('TYPING.WORDS', { count: words })}
			<span aria-hidden="true"> · </span>
			{t('TYPING.CHARACTERS', { count: characters })}
		</p>
	);
}
