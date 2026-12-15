// The typing engine's data (plan Phase 8). Each type arrives with the
// function that uses it (plan D22's rule).

/**
 * How strictly typography counts (plan §3.5): `relaxed`, the default, shows
 * what is typed for the characters no single key types (`…` as `...`, `œ` as
 * `oe`, plan 8.2c) and will accept equivalent glyphs (8.3); `exact` keeps the
 * text as written.
 */
export type Typography = 'relaxed' | 'exact';

/**
 * How a break is typed (plan §3.5): `enter`, the default, expects Enter;
 * `space` accepts Enter or a space.
 */
export type LineBreaks = 'enter' | 'space';

/** The settings that decide whether a typed key matches the text (8.3). */
export interface MatchOptions {
	typography: Typography;
	lineBreaks: LineBreaks;
}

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
