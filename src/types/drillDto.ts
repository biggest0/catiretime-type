// The drill lessons as the backend sends them (snake_case; handoff §22,
// plan D23). Only `api/`, `store/api/` and `mappers/` use them: components,
// hooks and pages use `drillTypes.ts`, and an ESLint rule stops them
// importing a `*Dto` file.
//
// Only the fields this app reads are listed. The backend also sends each
// lesson's `position`; the list already comes in that order, so the mapper
// leaves it behind.

/** A drill lesson from the backend: a set of keys, and its text. */
export interface DrillDTO {
	_id: string;
	/** In the language asked, else English. */
	title: string;
	/** Every key the lesson uses, each once, no space: `"asdfjkl;ei"`. */
	keys: string;
	/** The keys it introduces, among `keys`: `"ei"`. */
	new_keys: string;
	/**
	 * The lesson as written: groups of its keys with one space between, a
	 * paragraph per stage.
	 */
	paragraphs: string[];
}

/** Every lesson the backend has, in its order. */
export interface DrillLessonsResponseDTO {
	drills: DrillDTO[];
}
