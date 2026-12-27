import type { ArticleDetailDTO, ArticleInfoDTO } from '@/types/articleDto';
import type { ArticleDetail, ArticleInfo } from '@/types/articleTypes';

/**
 * Turns the backend's article brief into the app's. Only the fields the app
 * reads are copied, so nothing else the backend sends reaches the screen.
 * The date stays the backend's ISO string: the page that shows it formats it
 * in its own language.
 *
 * @param dto - The brief as the backend sent it.
 * @returns The app's brief, e.g. `{ id, title, datePublishedIso, … }`.
 *   `summary` is left out when the backend sent none.
 */
export function mapDTOtoArticleInfo(dto: ArticleInfoDTO): ArticleInfo {
	const info: ArticleInfo = {
		id: dto._id,
		title: dto.title,
		datePublishedIso: dto.date_published,
		mainCategory: dto.main_category,
		subCategory: dto.sub_category,
	};
	if (dto.summary !== undefined) info.summary = dto.summary;
	return info;
}

/**
 * Turns the backend's whole article into the app's: the brief's fields
 * (`mapDTOtoArticleInfo`), then the paragraphs. The news report the satire
 * is about (`source`, `url`) is left behind: as on Çatire Time, it isn't
 * credited, since the article wasn't taken from it (owner, plan 11c).
 *
 * @param dto - The article as the by-id route sent it.
 * @returns The app's article, e.g. `{ id, title, paragraphs, … }`.
 */
export function mapDTOtoArticleDetail(dto: ArticleDetailDTO): ArticleDetail {
	return { ...mapDTOtoArticleInfo(dto), paragraphs: dto.paragraphs };
}
