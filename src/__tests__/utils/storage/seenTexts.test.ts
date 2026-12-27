import { afterEach, describe, expect, it, vi } from 'vitest';

import { SEEN_TEXTS } from '@/constants/keys';
import { readSeen, writeSeen } from '@/utils/storage/seenTexts';

afterEach(() => {
	sessionStorage.clear();
	vi.restoreAllMocks();
});

describe('readSeen', () => {
	it('gives nothing seen in a new tab', () => {
		expect(readSeen()).toEqual({ practice: [] });
	});

	it('gives back what was written, in this tab only (sessionStorage)', () => {
		writeSeen({ practice: [3, 1] });

		expect(readSeen()).toEqual({ practice: [3, 1] });
		expect(JSON.parse(sessionStorage.getItem(SEEN_TEXTS)!)).toEqual({
			practice: [3, 1],
		});
		expect(localStorage.getItem(SEEN_TEXTS)).toBeNull();
	});

	it.each([
		['text that is no JSON', '{practice'],
		['no object', '[1, 2]'],
		['null', 'null'],
		['no list', '{"practice": 3}'],
	])('gives nothing seen for %s', (_label, saved) => {
		sessionStorage.setItem(SEEN_TEXTS, saved);

		expect(readSeen()).toEqual({ practice: [] });
	});

	it('keeps only the whole numbers from 1 in a list', () => {
		sessionStorage.setItem(
			SEEN_TEXTS,
			JSON.stringify({ practice: [2, '3', 0, -1, 1.5, null, 7] })
		);

		expect(readSeen()).toEqual({ practice: [2, 7] });
	});

	it('gives nothing seen when the storage refuses, and never throws', () => {
		vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
			throw new Error('blocked');
		});

		expect(readSeen()).toEqual({ practice: [] });
	});
});

describe('writeSeen', () => {
	it('never throws when the storage refuses (blocked, or full)', () => {
		vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
			throw new Error('full');
		});

		expect(() => writeSeen({ practice: [1] })).not.toThrow();
	});
});
