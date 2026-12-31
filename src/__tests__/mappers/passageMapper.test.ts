import { describe, expect, it } from 'vitest';

import {
	mapDTOtoPassageDetail,
	mapDTOtoPassageInfo,
	mapDTOtoWork,
} from '@/mappers/passageMapper';
import type {
	PassageDetailDTO,
	PassageInfoDTO,
	WorkDTO,
} from '@/types/passageDto';

// Fixtures: a made-up work and original lines (plan §5.4: no published text
// in the tests).

/**
 * A work as the backend sends it.
 *
 * @param overrides - Fields to change.
 * @returns The work.
 */
function workDTO(overrides: Partial<WorkDTO> = {}): WorkDTO {
	return {
		_id: 'w1',
		title: 'Small Hours',
		author: 'Mara Quill',
		year: 1908,
		translator: 'Jules Arden',
		form: 'poem',
		lang: 'en',
		passage_count: 3,
		source_url: 'https://example.com/small-hours',
		...overrides,
	};
}

/**
 * A passage as a list sends it.
 *
 * @param overrides - Fields to change.
 * @returns The passage.
 */
function infoDTO(overrides: Partial<PassageInfoDTO> = {}): PassageInfoDTO {
	return {
		_id: 'p1',
		work_id: 'w1',
		work_title: 'Small Hours',
		author: 'Mara Quill',
		form: 'poem',
		lang: 'en',
		title: 'The Kettle',
		position: 2,
		excerpt: 'The kettle hums before the house is up',
		length: 'short',
		...overrides,
	};
}

/**
 * A passage with its text, as the by-id and random routes send it.
 *
 * @param overrides - Fields to change.
 * @returns The passage.
 */
function detailDTO(
	overrides: Partial<PassageDetailDTO> = {}
): PassageDetailDTO {
	const { excerpt, ...info } = infoDTO();
	void excerpt;
	return {
		...info,
		paragraphs: [
			'The kettle hums before the house is up,\nthe window holds the fog.',
			'The cat comes down the stairs at six\nand asks for nothing much.',
		],
		year: 1908,
		translator: 'Jules Arden',
		source_url: 'https://example.com/small-hours',
		...overrides,
	};
}

/** What the backend also sends, which this app doesn't read yet. */
const UNREAD_FIELDS = { license: 'public_domain', char_count: 120 };

describe('mapDTOtoWork (plan 12.3b)', () => {
	it("gives every field the app's name", () => {
		expect(mapDTOtoWork(workDTO())).toEqual({
			id: 'w1',
			title: 'Small Hours',
			author: 'Mara Quill',
			year: 1908,
			translator: 'Jules Arden',
			form: 'poem',
			lang: 'en',
			passageCount: 3,
			sourceUrl: 'https://example.com/small-hours',
		});
	});

	it('leaves behind what the app does not read', () => {
		const work = mapDTOtoWork({ ...workDTO(), ...UNREAD_FIELDS });

		for (const name of [...Object.keys(UNREAD_FIELDS), 'passage_count']) {
			expect(work).not.toHaveProperty(name);
		}
	});

	it('leaves each optional field out, not undefined, when the backend sent none', () => {
		const sent = workDTO();
		delete sent.year;
		delete sent.translator;
		delete sent.source_url;

		const work = mapDTOtoWork(sent);

		for (const name of ['year', 'translator', 'sourceUrl']) {
			expect(work).not.toHaveProperty(name);
		}
	});

	it("reads its first passage as a list's passage, and leaves it out when the backend sent none (plan 12.5i-2b; handoff §23)", () => {
		const first = infoDTO({ position: 1 });

		expect(mapDTOtoWork(workDTO({ first_passage: first }))).toMatchObject({
			firstPassage: mapDTOtoPassageInfo(first),
		});
		expect(mapDTOtoWork(workDTO())).not.toHaveProperty('firstPassage');
	});
});

describe('mapDTOtoPassageInfo (plan 12.3b)', () => {
	it("gives every field the app's name", () => {
		expect(mapDTOtoPassageInfo(infoDTO())).toEqual({
			id: 'p1',
			workId: 'w1',
			workTitle: 'Small Hours',
			author: 'Mara Quill',
			form: 'poem',
			lang: 'en',
			title: 'The Kettle',
			position: 2,
			excerpt: 'The kettle hums before the house is up',
			lengthBand: 'short',
		});
	});

	it('leaves behind what the app does not read', () => {
		const info = mapDTOtoPassageInfo({ ...infoDTO(), ...UNREAD_FIELDS });

		for (const name of [...Object.keys(UNREAD_FIELDS), 'work_id', 'length']) {
			expect(info).not.toHaveProperty(name);
		}
	});

	it('leaves the title out, not undefined, when the backend sent none', () => {
		const sent = infoDTO();
		delete sent.title;

		expect(mapDTOtoPassageInfo(sent)).not.toHaveProperty('title');
	});
});

describe('mapDTOtoPassageDetail (plan 12.3b)', () => {
	it("gives every field the app's name, the paragraphs as sent", () => {
		expect(mapDTOtoPassageDetail(detailDTO())).toEqual({
			id: 'p1',
			workId: 'w1',
			workTitle: 'Small Hours',
			author: 'Mara Quill',
			form: 'poem',
			lang: 'en',
			title: 'The Kettle',
			position: 2,
			lengthBand: 'short',
			// a stanza's lines stay joined: the typing text splits them (12.3d)
			paragraphs: [
				'The kettle hums before the house is up,\nthe window holds the fog.',
				'The cat comes down the stairs at six\nand asks for nothing much.',
			],
			year: 1908,
			translator: 'Jules Arden',
			sourceUrl: 'https://example.com/small-hours',
		});
	});

	it('leaves behind what the app does not read, and has no excerpt', () => {
		const detail = mapDTOtoPassageDetail({
			...detailDTO(),
			...UNREAD_FIELDS,
		});

		for (const name of [...Object.keys(UNREAD_FIELDS), 'excerpt']) {
			expect(detail).not.toHaveProperty(name);
		}
	});

	it('leaves each optional field out, not undefined, when the backend sent none', () => {
		const sent = detailDTO();
		delete sent.title;
		delete sent.year;
		delete sent.translator;
		delete sent.source_url;

		const detail = mapDTOtoPassageDetail(sent);

		for (const name of ['title', 'year', 'translator', 'sourceUrl']) {
			expect(detail).not.toHaveProperty(name);
		}
	});
});
