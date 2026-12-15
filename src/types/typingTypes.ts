// The typing engine's data (plan Phase 8). Each type arrives with the
// function that uses it (plan D22's rule).

/**
 * What separates a segment from the next one: a line break, or a paragraph
 * or stanza break (one Enter, drawn with a gap).
 */
export type BreakKind = 'line' | 'paragraph';

/** One piece of a text as the backend gives it, and what follows it. */
export interface TextSegment {
	text: string;
	/** What follows: a break, or `'end'` for the last segment. */
	breakAfter: BreakKind | 'end';
}

/** A break in a prepared text: the position of its `\n` and its kind. */
export interface TextBreak {
	index: number;
	kind: BreakKind;
}

/** A word's characters: from `start` up to, not including, `end`. */
export interface WordSpan {
	start: number;
	end: number;
}

/**
 * A text ready to type (`prepareText`): its characters as a reader sees
 * them (graphemes: an "é" or an emoji family is one), where its breaks are,
 * and its words.
 */
export interface PreparedText {
	graphemes: readonly string[];
	breaks: readonly TextBreak[];
	words: readonly WordSpan[];
}
