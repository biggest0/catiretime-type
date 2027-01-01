import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import type { PreparedText } from '@/types/typingTypes';
import { chunkCount, textLength } from '@/utils/typing/textLength';

interface TextLengthProps {
	/** The text of the run, as it's typed. */
	prepared: PreparedText;
	/**
	 * What it counts besides characters: words, or a drill's chunks (12.5f:
	 * letter groups are no words). Words by default.
	 */
	unit?: 'words' | 'chunks';
}

/**
 * How long the text is, in a quiet line under it (plan 9.3g; owner,
 * 2026-12-22): "49 words · 261 characters", so a visitor knows before
 * starting (the window shows three lines at a time). The whole text, the
 * same during the run: how far they've got is `LiveStats`' to show. Left,
 * under the text's start (owner, 9.3g: a).
 *
 * Real text, read by screen readers (the drawn text isn't); the dot between
 * the counts isn't read out. A drill counts its chunks instead of words
 * (plan 12.5f): "25 chunks · 119 characters".
 *
 * @param props.prepared - The run's prepared text.
 * @param props.unit - Words, or a drill's chunks.
 * @returns The line.
 */
export default function TextLength({
	prepared,
	unit = 'words',
}: TextLengthProps) {
	const { t } = useTranslation();
	// counted once per text: it changes only with a new run's text
	const { words, characters } = useMemo(() => textLength(prepared), [prepared]);
	const chunks = useMemo(() => chunkCount(prepared), [prepared]);

	return (
		<p className="text-sm text-muted-foreground">
			{unit === 'chunks'
				? t('TYPING.CHUNK_COUNT', { count: chunks })
				: t('TYPING.WORDS', { count: words })}
			<span aria-hidden="true"> · </span>
			{t('TYPING.CHARACTERS', { count: characters })}
		</p>
	);
}
