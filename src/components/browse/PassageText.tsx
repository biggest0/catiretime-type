import { skipToken } from '@reduxjs/toolkit/query/react';
import { useState } from 'react';

import { ReadMore } from '@/components/browse/ReadMore';
import { useGetPassageQuery } from '@/store/api/passageEndpoints';
import type { PassageInfo } from '@/types/passageTypes';

/** What the backend ends a cut excerpt with, only a cut one (handoff §22). */
const CUT_MARK = '…';

interface PassageTextProps {
	/** The passage, as a list gives it: its excerpt, not its text. */
	passage: PassageInfo;
	/** What its card is named by, in the button's name ("Read More: <name>"). */
	name: string;
}

/**
 * A passage's text on a Browse card (plan 12.5i-2c; owner: 1a, 2a, 3 "Read
 * more", 4a): its excerpt, and, when the excerpt was cut (it ends in "…",
 * the backend's sign of it), `ReadMore`'s button under it, which opens the
 * whole text in the excerpt's place. The text is asked for only then, by
 * its id (`getPassage`, the typing page's own request, so its Type This
 * then finds it cached), once.
 *
 * @param props.passage - The passage.
 * @param props.name - What its card is named by.
 * @returns The text and its button.
 */
export function PassageText({ passage, name }: PassageTextProps) {
	const [asked, setAsked] = useState(false);
	const whole = useGetPassageQuery(asked ? passage.id : skipToken);

	return (
		<ReadMore
			shut={passage.excerpt}
			more={passage.excerpt.endsWith(CUT_MARK)}
			paragraphs={whole.currentData?.paragraphs}
			name={name}
			onOpen={() => setAsked(true)}
			loading={!whole.currentData && whole.isFetching}
			failed={!whole.currentData && whole.isError}
			onRetry={() => void whole.refetch()}
		/>
	);
}
