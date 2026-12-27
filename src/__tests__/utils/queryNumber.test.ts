import { describe, expect, it } from 'vitest';

import { readQueryNumber } from '@/utils/queryNumber';

describe('readQueryNumber', () => {
	it.each([
		['1', 1],
		['2', 2],
		['999', 999],
	])('reads %j as %i', (value, expected) => {
		expect(readQueryNumber(value)).toBe(expected);
	});

	it.each([null, '', '0', '-1', '1.5', '2x', ' 2', 'two', '1000', '02'])(
		'gives 1 for %j, which is no number from 1 to 999',
		(value) => {
			expect(readQueryNumber(value)).toBe(1);
		}
	);
});
