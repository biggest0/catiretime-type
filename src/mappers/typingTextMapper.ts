import { PARENT_SITE } from '@/constants/site';
import type { ArticleDetail } from '@/types/articleTypes';
import type { DrillLesson } from '@/types/drillTypes';
import type { PassageDetail } from '@/types/passageTypes';
import type { Quote } from '@/types/quoteTypes';
import type {
	ArticleText,
	TextSegment,
	TypingText,
	WorkCredit,
} from '@/types/typingTypes';
import { cleanSegmentText, splitGraphemes } from '@/utils/typing/prepareText';

/**
 * Where Çatire Time shows one article: its address pattern `/article/:id`
 * (Çatire's `ROUTE_PATTERNS.ARTICLE`). Change it here if Çatire's does.
 */
const PARENT_ARTICLE_PATH = '/article/';

/**
 * How many characters of a quote name it, at most (owner, 12.3d: 2a), "…"
 * aside.
 */
const QUOTE_TITLE_LENGTH = 40;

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
 * Paragraphs as segments: a paragraph break between them, the end after
 * the last (an article's, a prose passage's, a drill lesson's). Kept as
 * sent: `prepareText` cleans every text, in one place.
 *
 * @param paragraphs - The paragraphs.
 * @returns One segment each; none for none.
 */
function paragraphSegments(paragraphs: readonly string[]): TextSegment[] {
	const last = paragraphs.length - 1;
	return paragraphs.map((text, index): TextSegment => ({
		text,
		breakAfter: index === last ? 'end' : 'paragraph',
	}));
}

/**
 * A poem's stanzas as segments (plan 12.3d, D10): each line its own, typed
 * with Enter (a line break), a stanza's last line followed by a stanza's
 * gap (a paragraph break), the end after the last. A stanza's lines come
 * joined by `\n`; one ending in `\n` gives an empty line, which
 * `prepareText` drops, so its stanza's gap stays.
 *
 * @param stanzas - The poem's stanzas, as the backend sends them.
 * @returns One segment per line; none for none.
 */
function stanzaSegments(stanzas: readonly string[]): TextSegment[] {
	const segments: TextSegment[] = [];
	stanzas.forEach((stanza, s) => {
		const lines = stanza.split('\n');
		lines.forEach((text, l) => {
			const stanzaEnds = l === lines.length - 1;
			const poemEnds = stanzaEnds && s === stanzas.length - 1;
			segments.push({
				text,
				breakAfter: poemEnds ? 'end' : stanzaEnds ? 'paragraph' : 'line',
			});
		});
	});
	return segments;
}

/**
 * What names a quote (owner, 12.3d: 2a): its opening words, as a reader
 * sees them (spaces tidied, an accent with its letter: `cleanSegmentText`
 * and graphemes), up to `QUOTE_TITLE_LENGTH` characters. Longer, it's cut
 * at the last space within them (in the middle of a word only for one that
 * long), and "…" follows, with no space or punctuation before it.
 *
 * @param text - The quote.
 * @returns e.g. `'The cat on the third floor keeps its own…'`, or the
 *   whole quote when it's short enough.
 */
function quoteTitle(text: string): string {
	const graphemes = splitGraphemes(cleanSegmentText(text));
	if (graphemes.length <= QUOTE_TITLE_LENGTH) return graphemes.join('');

	// the last space up to just after the limit: a word ending right at it
	// stays whole
	const space = graphemes.lastIndexOf(' ', QUOTE_TITLE_LENGTH);
	const cut = space > 0 ? space : QUOTE_TITLE_LENGTH;
	const words = graphemes
		.slice(0, cut)
		.join('')
		.replace(/[\s\p{P}]+$/u, '');
	return `${words}…`;
}

/**
 * A work's credit (owner, 12.3d: 1a): its author, and what's known of the
 * work, each field left out when there's none.
 *
 * @param source - A quote or a passage: the fields they share.
 * @returns e.g. `{ type: 'work', author, workTitle, year, sourceUrl }`.
 */
function workCredit(
	source: Pick<
		Quote,
		'author' | 'workTitle' | 'year' | 'translator' | 'sourceUrl'
	>
): WorkCredit {
	const credit: WorkCredit = { type: 'work', author: source.author };
	if (source.workTitle !== undefined) credit.workTitle = source.workTitle;
	if (source.year !== undefined) credit.year = source.year;
	if (source.translator !== undefined) credit.translator = source.translator;
	if (source.sourceUrl !== undefined) credit.sourceUrl = source.sourceUrl;
	return credit;
}

/**
 * Turns an article into the text a run types (plan 11c): each paragraph a
 * segment, with a paragraph break between them and the end after the last.
 * The paragraphs are kept as sent: `prepareText` cleans every text, in one
 * place. The credit is Çatire Time's, a publisher's (12.3d), linked to the
 * article there, and never the news report it's about (owner, 11c: 1a, as
 * Çatire Time does).
 *
 * @param article - The article, as `getArticleDetail` gives it.
 * @returns The typing text, e.g. `{ id, kind: 'article', title, segments,
 *   attribution: { type: 'publisher', publisher: 'Çatire Time',
 *   sourceUrl } }`. An article with no paragraphs gives no segments.
 */
export function mapArticleDetailToTypingText(
	article: ArticleDetail
): ArticleText {
	return {
		id: article.id,
		kind: 'article',
		title: article.title,
		segments: paragraphSegments(article.paragraphs),
		attribution: {
			type: 'publisher',
			publisher: PARENT_SITE.name,
			sourceUrl: parentArticleUrl(article.id),
		},
	};
}

/**
 * Turns a quote into the text a run types (plan 12.3d): one segment, as
 * sent, named by its opening words (`quoteTitle`) and credited to its
 * author and work.
 *
 * @param quote - The quote, as `getQuote` or `getRandomQuotes` gives it.
 * @returns The typing text, e.g. `{ id, kind: 'quote', title: 'The cat on
 *   the third floor keeps its own…', segments, attribution: { type: 'work',
 *   author, … } }`.
 */
export function mapQuoteToTypingText(quote: Quote): TypingText {
	return {
		id: quote.id,
		kind: 'quote',
		title: quoteTitle(quote.text),
		segments: [{ text: quote.text, breakAfter: 'end' }],
		attribution: workCredit(quote),
	};
}

/**
 * Turns a passage into the text a run types (plan 12.3d): a poem line by
 * line (`stanzaSegments`), prose by the paragraph, as an article. Its kind
 * is its work's form, Prose or Poems (12.5c: two kinds on the page). Named by
 * its own title (a poem's, a chapter's), else its work's; credited to the
 * work's author, its own title when it has one (12.5a), the work, its year,
 * translator and source.
 *
 * @param passage - The passage, as `getPassage` or `getRandomPassages`
 *   gives it.
 * @returns The typing text, e.g. `{ id, kind: 'poem', title: 'The
 *   Kettle', segments, attribution: { type: 'work', author, passageTitle:
 *   'The Kettle', workTitle, … } }`.
 */
export function mapPassageToTypingText(passage: PassageDetail): TypingText {
	const attribution = workCredit(passage);
	if (passage.title !== undefined) attribution.passageTitle = passage.title;
	return {
		id: passage.id,
		kind: passage.form,
		title: passage.title ?? passage.workTitle,
		segments:
			passage.form === 'poem'
				? stanzaSegments(passage.paragraphs)
				: paragraphSegments(passage.paragraphs),
		attribution,
	};
}

/**
 * A drill lesson as written, as segments (plan 12.5e): **one line**, its
 * paragraphs a space apart (owner, 12.13c-3: "we don't need a line break,
 * lets just have them be continuous like the text generated from the
 * chunks or seconds runs"), so it's typed as a random test is, with no
 * Enter and no gap drawn between them; a paragraph break each until then,
 * as an article's. No typing text: a lesson has no credit, and the page's
 * line says what Drills is.
 *
 * @param lesson - The lesson, built in or the backend's.
 * @returns One segment, the whole lesson.
 */
export function mapDrillLessonToSegments(lesson: DrillLesson): TextSegment[] {
	return [{ text: lesson.paragraphs.join(' '), breakAfter: 'end' }];
}
