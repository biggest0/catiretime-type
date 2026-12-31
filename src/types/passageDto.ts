// The library's shapes as the backend sends them (snake_case; handoff §22):
// its works, and their passages. Only `api/`, `store/api/` and `mappers/`
// use them: components, hooks and pages use `passageTypes.ts`, and an
// ESLint rule stops them importing a `*Dto` file.
//
// Only the fields this app reads are listed. The backend also sends each
// item's licence, and a passage's character count, which nothing here shows
// yet; the mapper leaves them behind.

/** A work of the library: a novel, or a collection of poems. */
export interface WorkDTO {
	_id: string;
	title: string;
	author: string;
	year?: number;
	/** A translated work's translator: its own entry, in its own corpus. */
	translator?: string;
	form: 'prose' | 'poem';
	/** The corpus it's in. */
	lang: 'en' | 'fr';
	passage_count: number;
	/** Where the text was taken from, e.g. a digital library's page. */
	source_url?: string;
	/**
	 * Its passage at position 1, as a list sends it (handoff §23); none for a
	 * work with no passage, or from a backend before §23.
	 */
	first_passage?: PassageInfoDTO;
}

/** A page of the works, and how many match in all. */
export interface WorksResponseDTO {
	works: WorkDTO[];
	count: number;
}

/** A passage as lists send it: everything but its paragraphs. */
export interface PassageInfoDTO {
	_id: string;
	work_id: string;
	work_title: string;
	author: string;
	form: 'prose' | 'poem';
	lang: 'en' | 'fr';
	/** A poem's title or a chapter's name; none for most prose. */
	title?: string;
	/** Its place in the work, from 1. */
	position: number;
	/** About its first 150 characters, cut at a word. */
	excerpt: string;
	length: 'short' | 'medium' | 'long';
}

/** A page of passages, and how many match in all. */
export interface PassagesResponseDTO {
	passages: PassageInfoDTO[];
	count: number;
}

/** One passage, with its text and its work's credit. */
export interface PassageDetailDTO extends Omit<PassageInfoDTO, 'excerpt'> {
	/**
	 * One string per paragraph; for a poem, one per stanza, its lines joined
	 * by "\n".
	 */
	paragraphs: string[];
	year?: number;
	translator?: string;
	source_url?: string;
}

/** Random passages, as the random route sends them. */
export interface RandomPassagesResponseDTO {
	/** 1 to the count asked, none of those left out. */
	passages: PassageDetailDTO[];
}
