import type { DrillDTO } from '@/types/drillDto';
import type { DrillLesson } from '@/types/drillTypes';

/**
 * Turns the backend's drill lesson into the app's (plan 12.3c, D23). Only the
 * fields the app reads are copied: not its `position`, as the list already
 * comes in that order. The keys and the text are kept as sent (`prepareText`
 * cleans a text; a random test splits the keys into characters, 12.4).
 *
 * @param dto - The lesson as the backend sent it.
 * @returns The app's lesson, e.g. `{ id, title, keys: 'asdfjkl;ei',
 *   newKeys: 'ei', paragraphs }`.
 */
export function mapDTOtoDrillLesson(dto: DrillDTO): DrillLesson {
	return {
		id: dto._id,
		title: dto.title,
		keys: dto.keys,
		newKeys: dto.new_keys,
		paragraphs: dto.paragraphs,
	};
}
