import type { Language } from '@/i18n/types';
import type { LengthBand } from '@/types/contentTypes';

/** Whether a work is written in prose, or is poems (typed line by line). */
export type WorkForm = 'prose' | 'poem';

/** A work of the library, as the app reads it (plan 12.3b, handoff §22). */
export interface Work {
	id: string;
	title: string;
	author: string;
	/** Left out when the backend sent none. */
	year?: number;
	/** A translated work's translator; left out when it isn't one. */
	translator?: string;
	form: WorkForm;
	/**
	 * The corpus it's in: a translated work is its own entry, in its
	 * translation's language (nothing is translated, handoff §22).
	 */
	lang: Language;
	/** How many passages it has. */
	passageCount: number;
	/** Where the text was taken from; left out when the backend sent none. */
	sourceUrl?: string;
	/**
	 * Its first passage, as a list gives it (plan 12.5i-2b; handoff §23); left
	 * out when the backend sent none.
	 */
	firstPassage?: PassageInfo;
}

/** A page of the works, and how many match in all (for the pages). */
export interface WorkResponse {
	works: Work[];
	count: number;
}

/** A passage for a list: everything but its paragraphs. */
export interface PassageInfo {
	id: string;
	workId: string;
	workTitle: string;
	author: string;
	form: WorkForm;
	/** The corpus it's in, its work's. */
	lang: Language;
	/** A poem's title or a chapter's name; left out for most prose. */
	title?: string;
	/** Its place in the work, from 1. */
	position: number;
	/** About its first 150 characters, cut at a word by the backend. */
	excerpt: string;
	/** How long it is to type (`length` as sent). */
	lengthBand: LengthBand;
}

/** A page of passages, and how many match in all (for the pages). */
export interface PassageResponse {
	passages: PassageInfo[];
	count: number;
}

/**
 * One passage with its text and its work's credit: what a run types. No
 * excerpt: the whole text is there.
 */
export interface PassageDetail extends Omit<PassageInfo, 'excerpt'> {
	/**
	 * One string per paragraph; for a poem, one per stanza, its lines joined
	 * by `\n`.
	 */
	paragraphs: string[];
	/** The work's year; left out when the backend sent none. */
	year?: number;
	/** The work's translator; left out when it isn't a translation. */
	translator?: string;
	/** Where the work was taken from; left out when the backend sent none. */
	sourceUrl?: string;
}
