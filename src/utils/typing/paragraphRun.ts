import type { TextSegment } from '@/types/typingTypes';

/** An article a run can take paragraphs from: its id and its paragraphs. */
export interface RunArticle {
	id: string;
	/** Its paragraphs, one segment each (`mapArticleDetailToTypingText`). */
	segments: readonly TextSegment[];
}

/** Where the next run starts: the address it gets (`articleQuery`). */
export interface NextRun {
	/** The articles listed that still have paragraphs; none: random ones. */
	ids: string[];
	/** The paragraph it starts from in the first. */
	from: number;
}

/** The paragraphs one run takes, whose they are, and where the next starts. */
export interface ParagraphRun<Article extends RunArticle> {
	/** The run's text: the paragraphs taken, the end after the last. */
	segments: TextSegment[];
	/** The articles a paragraph was taken from, in order (the credits). */
	taken: Article[];
	/** How many paragraphs the articles given couldn't give. */
	missing: number;
	/** Where the next run starts. */
	next: NextRun;
}

/**
 * Takes a run's paragraphs from the articles listed (plan 11e, D13; across
 * articles, 11g-2): `count` of them in order, from paragraph `from` of the
 * first, then on into the next one from its first, a paragraph break
 * between them and the end after the last. An article with no paragraphs
 * gives none and isn't credited. What the articles can't give is
 * `missing`: the page fills it with random articles (owner, 11e: 3a,
 * "filling up from other articles comes with the random route"). A `from`
 * past the first's end starts from its first (an address that no longer
 * fits the article still opens it).
 *
 * @param articles - The articles listed, in order (`TypingText`s, here).
 * @param from - The paragraph to start from in the first, from 1.
 * @param count - How many to take (the setting, 1 to 4).
 * @returns The run's segments, the articles they came from, how many are
 *   missing, and where the next run starts, e.g. for two articles of two
 *   paragraphs and a count of 3: `{ segments: [A1, A2, B1], taken: [A, B],
 *   missing: 0, next: { ids: ['B'], from: 2 } }`.
 */
export function paragraphRun<Article extends RunArticle>(
	articles: readonly Article[],
	from: number,
	count: number
): ParagraphRun<Article> {
	const texts: string[] = [];
	const taken: Article[] = [];
	let index = 0;
	let paragraph =
		articles.length > 0 && from <= articles[0].segments.length ? from : 1;

	// in order, an article at a time, until the run has its count
	while (index < articles.length && texts.length < count) {
		const article = articles[index];
		if (paragraph <= article.segments.length) {
			texts.push(article.segments[paragraph - 1].text);
			if (taken[taken.length - 1] !== article) taken.push(article);
			paragraph += 1;
		} else {
			index += 1;
			paragraph = 1;
		}
	}
	// the next run starts after the last paragraph taken: past an
	// article's end, in the next one that has a paragraph
	while (
		index < articles.length &&
		paragraph > articles[index].segments.length
	) {
		index += 1;
		paragraph = 1;
	}

	return {
		segments: texts.map((text, i) => ({
			text,
			breakAfter: i === texts.length - 1 ? 'end' : 'paragraph',
		})),
		taken,
		missing: count - texts.length,
		next: { ids: articles.slice(index).map(({ id }) => id), from: paragraph },
	};
}
