import { describe, expect, it } from 'vitest';

import { mapDTOtoDrillLesson } from '@/mappers/drillMapper';
import type { DrillDTO } from '@/types/drillDto';

/**
 * A lesson as the backend sends it.
 *
 * @param overrides - Fields to change.
 * @returns The lesson.
 */
function drillDTO(overrides: Partial<DrillDTO> = {}): DrillDTO {
	return {
		_id: 'd1',
		title: 'Home row, then E and I',
		keys: 'asdfjkl;ei',
		new_keys: 'ei',
		paragraphs: ['e i ei ie', 'ei le ki sie'],
		...overrides,
	};
}

describe('mapDTOtoDrillLesson (plan 12.3c)', () => {
	it("gives every field the app's name, the keys and the text as sent", () => {
		expect(mapDTOtoDrillLesson(drillDTO())).toEqual({
			id: 'd1',
			title: 'Home row, then E and I',
			keys: 'asdfjkl;ei',
			newKeys: 'ei',
			paragraphs: ['e i ei ie', 'ei le ki sie'],
		});
	});

	it('leaves behind what the app does not read: its place, as the list comes in order', () => {
		const lesson = mapDTOtoDrillLesson({
			...drillDTO(),
			position: 3,
		} as DrillDTO);

		for (const name of ['position', '_id', 'new_keys']) {
			expect(lesson).not.toHaveProperty(name);
		}
	});
});
