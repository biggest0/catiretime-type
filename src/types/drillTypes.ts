/**
 * A drill lesson (plan D23): letter groups that build muscle memory, typed
 * as written or as a random test of its keys. One shape whatever it came
 * from (owner, 12.3c: a): the backend's (12.3c), or one of the twenty built
 * into the app (12.4, its title translated when the list is put together).
 */
export interface DrillLesson {
	/** A built-in lesson's number (`'7'`), or a backend lesson's UUID. */
	id: string;
	/** In the page's language. */
	title: string;
	/**
	 * Every key the lesson uses, each once: what a random test of it may
	 * draw from, e.g. `'asdfjkl;ei'`.
	 */
	keys: string;
	/**
	 * The keys it introduces, among `keys`: each group of a random test holds
	 * one at least, e.g. `'ei'`.
	 */
	newKeys: string;
	/** The lesson as written: groups of its keys, a paragraph per stage. */
	paragraphs: string[];
}

/**
 * What a random test is made from (plan 12.4b): a lesson's keys and its
 * new ones, a `DrillLesson`'s or a built-in lesson's.
 */
export type DrillKeys = Pick<DrillLesson, 'keys' | 'newKeys'>;
