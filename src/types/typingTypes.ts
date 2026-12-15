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

/**
 * What a wrong key does (plan §3.5, D8): `lenient`, the default, marks it and
 * moves on, and Backspace corrects; `strict` marks it and waits for the right
 * key (8.4c). Deleting works the same in both (owner, 8.4c).
 */
export type ErrorMode = 'lenient' | 'strict';

/** The settings a run is made with; changing one restarts it (plan §3.3). */
export interface RunOptions extends MatchOptions {
	errorMode: ErrorMode;
}

/**
 * Where a character stands: not reached yet, typed right, typed wrong, or
 * wrong at first and then typed right. A plain name, never a number code
 * (owner, 8.4a: it reads as it is in tests and a debugger).
 */
export type CharState = 'pending' | 'correct' | 'incorrect' | 'corrected';

/**
 * What the input sends the engine: typed text, Backspace, or a word deleted
 * (Alt+Backspace on a Mac: the browser says which keys, Phase 9). `t` is when
 * it happened, in milliseconds (`performance.now()` in the app): the engine
 * reads no clock.
 */
export type EngineEvent =
	| { type: 'insert'; text: string; t: number }
	| { type: 'deleteBackward'; t: number }
	| { type: 'deleteWordBackward'; t: number };

/**
 * One typed character, as the metrics read it (plan 8.5): when, where in the
 * text, what was expected, what came, and whether it counted. Backspaces
 * aren't logged (owner, 8.4a: the metrics and the saved result count typed
 * characters only).
 */
export interface Keystroke {
	t: number;
	index: number;
	expected: string;
	typed: string;
	correct: boolean;
}

/** Where a run stands: not started, being typed, or done. */
export type RunStatus = 'idle' | 'running' | 'finished';

/**
 * One run of a text (plan 8.4): what `createRun` makes and `applyEvent`
 * returns. Never changed in place: each event gives a new one, as React's
 * `useReducer` needs.
 */
export interface RunState {
	prepared: PreparedText;
	options: RunOptions;
	status: RunStatus;
	/** The cursor: the position of the next character to type. */
	index: number;
	/** One per grapheme of `prepared`, in order. */
	states: readonly CharState[];
	/** Every typed character, in order. */
	keystrokes: readonly Keystroke[];
	/** The first insert's `t`; `null` before it. */
	startedAt: number | null;
	/** When the run finished; `null` until then. */
	endedAt: number | null;
}
