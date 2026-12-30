// The typing engine's data (plan Phase 8). Each type arrives with the
// function that uses it (plan D22's rule).

import type { TextKind } from '@/constants/routes';

/**
 * How strictly typography counts (plan §3.5): `relaxed`, the default, shows
 * what is typed for the characters no single key types (`…` as `...`, `œ` as
 * `oe`, plan 8.2c), accepts equivalent glyphs (8.3) and a letter with its
 * accents left off (8.7b); `exact` keeps the text as written.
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

/**
 * An article's credit (plan 11c): who published it and where it can be
 * read in full, in the text's line above it (under it until 0.7.1).
 */
export interface PublisherCredit {
	type: 'publisher';
	/** Who published it, e.g. `'Çatire Time'`. */
	publisher: string;
	/** Where it can be read in full, e.g. the article on Çatire Time. */
	sourceUrl: string;
}

/**
 * A quote's or a passage's credit (plan 12.3d, §5.4): who wrote it, and
 * from what; the credit line reads it (12.5a). A field the text has none
 * of is left out.
 */
export interface WorkCredit {
	type: 'work';
	author: string;
	/** A passage's own title, a poem's or a chapter's (12.5a). */
	passageTitle?: string;
	/** The work it's from (a passage's always, a quote's when known). */
	workTitle?: string;
	/** Its year: a translation's, for a translation (handoff §22). */
	year?: number;
	/** A translation's translator. */
	translator?: string;
	/**
	 * Where the text was taken from, e.g. a digital library's page. Never
	 * shown or linked (owner, 12.5a: 2c, no link out of the site).
	 */
	sourceUrl?: string;
}

/**
 * What a text is credited with, one kind or the other (owner, 12.3d: 1a):
 * `type` says which, so the credit line draws each its own way.
 */
export type Attribution = PublisherCredit | WorkCredit;

/**
 * A text to type, whatever its kind (plan §3.3, 11c): each kind's mapper
 * gives one, so the typing page and the run never know where it came from.
 * No language field: every article is in English and French (owner, 11c),
 * so the text is in the language it was asked for; a quote or a passage is
 * in its own corpus's (`Quote.lang`), and whether the typing text needs to
 * say so is 12.5's (a language switch). No satire flag: the page shows no
 * notice (owner, 11d: "it's just a typing app"); the credit names Çatire
 * Time.
 */
export interface TypingText {
	/** The item's id in its kind, e.g. an article's. */
	id: string;
	kind: TextKind;
	/** What names it: an article's headline, a quote's opening words. */
	title: string;
	/** The text, as `prepareText` takes it. */
	segments: readonly TextSegment[];
	attribution: Attribution;
}

/**
 * An article as a typing text: credited to its publisher. The typing page's
 * runs are articles' so far, and the credit line draws only these until a
 * work's credit has its look (12.5).
 */
export type ArticleText = TypingText & {
	kind: 'article';
	attribution: PublisherCredit;
};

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
	/**
	 * A timed run's length in milliseconds, from its first key (plan 12.2a: a
	 * drill's random test); none for a run that ends with its text.
	 */
	timeLimitMs?: number;
}

/**
 * Where a character stands: not reached yet, typed right, typed wrong, or
 * wrong at first and then typed right. A plain name, never a number code
 * (owner, 8.4a: it reads as it is in tests and a debugger).
 */
export type CharState = 'pending' | 'correct' | 'incorrect' | 'corrected';

/**
 * What the input sends the engine: typed text, Backspace, or a word deleted
 * (Alt+Backspace on a Mac: the browser says which keys, Phase 9); and, from
 * the page's clock, that a timed run's time is up (plan 12.2a). `t` is when
 * it happened, in milliseconds (`performance.now()` in the app): the engine
 * reads no clock.
 */
export type EngineEvent =
	| { type: 'insert'; text: string; t: number }
	| { type: 'deleteBackward'; t: number }
	| { type: 'deleteWordBackward'; t: number }
	| { type: 'timeUp'; t: number };

/**
 * What `toEngineEvent` reads from a browser's `beforeinput` or
 * `compositionend` event (plan 9.1a). A real `InputEvent` or
 * `CompositionEvent` has these fields, so the input hook passes the event
 * itself; tests can pass a plain object.
 */
export interface InputEventFields {
	/** The event's name: `'beforeinput'` or `'compositionend'`. */
	type: string;
	/** What a `beforeinput` would do: `'insertText'`, `'deleteWordBackward'`… */
	inputType?: string;
	/** The text it carries, or `null` (a deletion, Enter). */
	data: string | null;
	/** Whether it's a step inside a composition (a dead key, an IME). */
	isComposing?: boolean;
	/** When the browser made it, on `performance.now()`'s clock, in ms. */
	timeStamp: number;
}

/**
 * One typed character in the log: when, where in the text, what was
 * expected, what came, and whether it counted. What the metrics count
 * (plan 8.5).
 */
export interface TypedKeystroke {
	type: 'insert';
	t: number;
	index: number;
	expected: string;
	typed: string;
	correct: boolean;
}

/**
 * A deletion in the log (owner, 8.7a): which kind, when, and the cursor
 * before and after. Logged only when it changed the run; `from` and `to` are
 * equal when it only cleared strict mode's waiting mistake at the start.
 */
export interface DeletionKeystroke {
	type: 'deleteBackward' | 'deleteWordBackward';
	t: number;
	from: number;
	to: number;
}

/**
 * A timed run's end in the log (plan 12.2a): `t` is the time limit's mark,
 * the first key's time plus the limit, whenever the page's clock said so.
 */
export interface TimeUpEntry {
	type: 'timeUp';
	t: number;
}

/**
 * One entry of a run's log: every event that changed the run, so the log
 * replays to the same run (owner, 8.7a: what the server will recompute a
 * result from, Phase 13). The `type` is the event's.
 */
export type Keystroke = TypedKeystroke | DeletionKeystroke | TimeUpEntry;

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
	/**
	 * Every typed character and every deletion that changed the run, in
	 * order.
	 */
	keystrokes: readonly Keystroke[];
	/**
	 * How many characters stood right (correct or corrected) at the end of
	 * each full second since the start, for the WPM chart (owner, 8.5). Noted
	 * when the next event after that second arrives (a pause repeats the
	 * count); a key exactly on a second's mark counts in that second.
	 */
	progress: readonly number[];
	/** The first insert's `t`; `null` before it. */
	startedAt: number | null;
	/** When the run finished; `null` until then. */
	endedAt: number | null;
}

/** One of the slowest words: its span, its text and its time per letter. */
export interface SlowWord {
	start: number;
	end: number;
	text: string;
	/**
	 * From the key before the word (usually the space) to the word's last key,
	 * divided by its length (owner, 8.5). The text's first word has no key
	 * before it: from its own first key.
	 */
	msPerChar: number;
}

/**
 * A finished run's results (plan 8.5), unrounded: the screen rounds them, and
 * the saved result will (Phase 13). WPM counts 5 characters as a word.
 */
export interface RunMetrics {
	/** From the first key (the clock starts there) to the finish. */
	durationMs: number;
	/** Characters ending correct or corrected, ÷ 5, ÷ minutes. */
	netWpm: number;
	/** Every typed key, wrong and deleted ones too, ÷ 5, ÷ minutes. */
	rawWpm: number;
	/** Right keys ÷ all keys, 0 to 100. */
	accuracy: number;
	/** 100 × (1 − the raw WPM's spread from second to second), 0 to 100. */
	consistency: number;
	/**
	 * The characters' final states, and how many keys were typed (deletions
	 * aren't counted).
	 */
	chars: {
		correct: number;
		incorrect: number;
		corrected: number;
		keystrokes: number;
	};
	/**
	 * One point per full second, the last running to the finish (owner, 8.5):
	 * net WPM so far (the last point is `netWpm`), and the raw WPM of each
	 * second.
	 */
	wpmSeries: { net: readonly number[]; raw: readonly number[] };
	/** For each expected character, how many wrong keys it got. */
	missedChars: Readonly<Record<string, number>>;
	/** The 5 words with the most time per letter, slowest first. */
	slowestWords: readonly SlowWord[];
}
