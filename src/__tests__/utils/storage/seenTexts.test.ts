import { afterEach, describe, expect, it, vi } from 'vitest';

import { SEEN_TEXTS } from '@/constants/keys';
import { readSeen, writeSeen } from '@/utils/storage/seenTexts';

const ARTICLE = '0ca44d28-1e3a-494d-bfbb-23948b6d4e96';
const OTHER = '7d1e5f3a-2b4c-4d6e-8f90-a1b2c3d4e5f6';

/** Nothing seen, of any kind. */
const NONE = { practice: [], article: [], quote: [], prose: [], poem: [] };

afterEach(() => {
	sessionStorage.clear();
	vi.restoreAllMocks();
});

describe('readSeen', () => {
	it('gives nothing seen in a new tab', () => {
		expect(readSeen()).toEqual(NONE);
	});

	it('gives back what was written, in this tab only (sessionStorage)', () => {
		writeSeen({
			practice: [3, 1],
			article: [ARTICLE],
			quote: [OTHER],
			prose: [ARTICLE],
			poem: [OTHER],
		});

		expect(readSeen()).toEqual({
			practice: [3, 1],
			article: [ARTICLE],
			quote: [OTHER],
			prose: [ARTICLE],
			poem: [OTHER],
		});
		expect(JSON.parse(sessionStorage.getItem(SEEN_TEXTS)!)).toEqual({
			practice: [3, 1],
			article: [ARTICLE],
			quote: [OTHER],
			prose: [ARTICLE],
			poem: [OTHER],
		});
		expect(localStorage.getItem(SEEN_TEXTS)).toBeNull();
	});

	it('reads a memory saved before the articles joined it (11g-1)', () => {
		sessionStorage.setItem(SEEN_TEXTS, JSON.stringify({ practice: [2] }));

		expect(readSeen()).toEqual({ ...NONE, practice: [2] });
	});

	it('reads a memory saved before the quotes joined it (12.5b)', () => {
		sessionStorage.setItem(
			SEEN_TEXTS,
			JSON.stringify({ practice: [2], article: [ARTICLE] })
		);

		expect(readSeen()).toEqual({ ...NONE, practice: [2], article: [ARTICLE] });
	});

	it("keeps only an id's shape in the quotes' list (12.5b)", () => {
		sessionStorage.setItem(
			SEEN_TEXTS,
			JSON.stringify({ quote: [OTHER, 'cats', 3, ARTICLE.toUpperCase()] })
		);

		expect(readSeen()).toEqual({ ...NONE, quote: [OTHER] });
	});

	it("keeps only an article id's shape in the articles' list (plan 11g-2)", () => {
		sessionStorage.setItem(
			SEEN_TEXTS,
			JSON.stringify({
				article: [ARTICLE, 'cats', 7, null, ARTICLE.toUpperCase(), OTHER],
			})
		);

		expect(readSeen()).toEqual({ ...NONE, article: [ARTICLE, OTHER] });
	});

	it('reads a memory saved before Prose and Poems joined it (12.5c)', () => {
		sessionStorage.setItem(
			SEEN_TEXTS,
			JSON.stringify({ practice: [2], article: [], quote: [OTHER] })
		);

		expect(readSeen()).toEqual({ ...NONE, practice: [2], quote: [OTHER] });
	});

	it("keeps only an id's shape in the passages' lists, each kind its own (12.5c)", () => {
		sessionStorage.setItem(
			SEEN_TEXTS,
			JSON.stringify({
				prose: [ARTICLE, 'cats', 3],
				poem: [OTHER, ARTICLE.toUpperCase()],
			})
		);

		expect(readSeen()).toEqual({ ...NONE, prose: [ARTICLE], poem: [OTHER] });
	});

	it.each([
		['text that is no JSON', '{practice'],
		['no object', '[1, 2]'],
		['null', 'null'],
		['no list', '{"practice": 3}'],
	])('gives nothing seen for %s', (_label, saved) => {
		sessionStorage.setItem(SEEN_TEXTS, saved);

		expect(readSeen()).toEqual(NONE);
	});

	it('keeps only the whole numbers from 1 in a list', () => {
		sessionStorage.setItem(
			SEEN_TEXTS,
			JSON.stringify({ practice: [2, '3', 0, -1, 1.5, null, 7] })
		);

		expect(readSeen()).toEqual({ ...NONE, practice: [2, 7] });
	});

	it('gives nothing seen when the storage refuses, and never throws', () => {
		vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
			throw new Error('blocked');
		});

		expect(readSeen()).toEqual(NONE);
	});
});

describe('writeSeen', () => {
	it('never throws when the storage refuses (blocked, or full)', () => {
		vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
			throw new Error('full');
		});

		expect(() => writeSeen({ ...NONE, practice: [1] })).not.toThrow();
	});
});
