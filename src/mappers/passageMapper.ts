import type {
	PassageDetailDTO,
	PassageInfoDTO,
	WorkDTO,
} from '@/types/passageDto';
import type { PassageDetail, PassageInfo, Work } from '@/types/passageTypes';

/**
 * Turns the backend's work into the app's (plan 12.3b). Only the fields the
 * app reads are copied, so nothing else the backend sends (its licence)
 * reaches the screen.
 *
 * @param dto - The work as the backend sent it.
 * @returns The app's work, e.g. `{ id, title, author, form, lang,
 *   passageCount }`. `year`, `translator`, `sourceUrl` and `firstPassage`
 *   (its first passage, as a list's, handoff §23) are left out when the
 *   backend sent none.
 */
export function mapDTOtoWork(dto: WorkDTO): Work {
	const work: Work = {
		id: dto._id,
		title: dto.title,
		author: dto.author,
		form: dto.form,
		lang: dto.lang,
		passageCount: dto.passage_count,
	};
	if (dto.year !== undefined) work.year = dto.year;
	if (dto.translator !== undefined) work.translator = dto.translator;
	if (dto.source_url !== undefined) work.sourceUrl = dto.source_url;
	if (dto.first_passage !== undefined) {
		work.firstPassage = mapDTOtoPassageInfo(dto.first_passage);
	}
	return work;
}

/**
 * The fields a passage has in a list and with its text alike.
 *
 * @param dto - The passage as the backend sent it, either way.
 * @returns Those fields, with the app's names; `title` left out when the
 *   backend sent none.
 */
function passageFields(
	dto: PassageInfoDTO | PassageDetailDTO
): Omit<PassageInfo, 'excerpt'> {
	const fields: Omit<PassageInfo, 'excerpt'> = {
		id: dto._id,
		workId: dto.work_id,
		workTitle: dto.work_title,
		author: dto.author,
		form: dto.form,
		lang: dto.lang,
		position: dto.position,
		lengthBand: dto.length,
	};
	if (dto.title !== undefined) fields.title = dto.title;
	return fields;
}

/**
 * Turns a passage the backend listed into the app's: everything but its
 * text, with the excerpt the backend cut (plan 12.3b). Its character count
 * and licence aren't read; `length` becomes `lengthBand`, as it isn't a
 * count.
 *
 * @param dto - The passage as a list sent it.
 * @returns The app's passage, e.g. `{ id, workId, workTitle, author, form,
 *   lang, position, excerpt, lengthBand }`.
 */
export function mapDTOtoPassageInfo(dto: PassageInfoDTO): PassageInfo {
	return { ...passageFields(dto), excerpt: dto.excerpt };
}

/**
 * Turns a passage with its text into the app's (plan 12.3b): the list's
 * fields, then the paragraphs as sent (a poem's stanzas keep their lines
 * joined by `\n`: the typing text splits them, 12.3d) and the work's credit.
 *
 * @param dto - The passage as the by-id or random route sent it.
 * @returns The app's passage, e.g. `{ id, workTitle, author, paragraphs,
 *   … }`. `year`, `translator` and `sourceUrl` are left out when the
 *   backend sent none.
 */
export function mapDTOtoPassageDetail(dto: PassageDetailDTO): PassageDetail {
	const detail: PassageDetail = {
		...passageFields(dto),
		paragraphs: dto.paragraphs,
	};
	if (dto.year !== undefined) detail.year = dto.year;
	if (dto.translator !== undefined) detail.translator = dto.translator;
	if (dto.source_url !== undefined) detail.sourceUrl = dto.source_url;
	return detail;
}
