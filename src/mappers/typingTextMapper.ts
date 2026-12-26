import { PARENT_SITE } from '@/constants/site';
import type { ArticleDetail } from '@/types/articleTypes';
import type { TextSegment, TypingText } from '@/types/typingTypes';

/**
 * Where Çatire Time shows one article: its address pattern `/article/:id`
 * (Çatire's `ROUTE_PATTERNS.ARTICLE`). Change it here if Çatire's does.
 */
const PARENT_ARTICLE_PATH = '/article/';

/**
 * The address of an article on Çatire Time.
 *
 * @param id - The article's id.
 * @returns e.g. `https://www.catiretime.com/article/0ca44d28-…`, the id
 *   encoded so it stays one part of the address (as backports K92).
 */
function parentArticleUrl(id: string): string {
	return `${PARENT_SITE.url}${PARENT_ARTICLE_PATH}${encodeURIComponent(id)}`;
}

/**
 * Turns an article into the text a run types (plan 11c): each paragraph a
 * segment, with a paragraph break between them and the end after the last.
 * The paragraphs are kept as sent: `prepareText` cleans every text, in one
 * place. The credit is Çatire Time's, linked to the article there, and never
 * the news report it's about (owner, 11c: 1a, as Çatire Time does).
 *
 * @param article - The article, as `getArticleDetail` gives it.
 * @returns The typing text, e.g. `{ id, kind: 'article', title, segments,
 *   attribution: { publisher: 'Çatire Time', sourceUrl }, isSatire: true }`.
 *   An article with no paragraphs gives no segments.
 */
export function mapArticleDetailToTypingText(
	article: ArticleDetail
): TypingText {
	const last = article.paragraphs.length - 1;
	const segments = article.paragraphs.map((text, index): TextSegment => ({
		text,
		breakAfter: index === last ? 'end' : 'paragraph',
	}));

	return {
		id: article.id,
		kind: 'article',
		title: article.title,
		segments,
		attribution: {
			publisher: PARENT_SITE.name,
			sourceUrl: parentArticleUrl(article.id),
		},
		isSatire: true,
	};
}
