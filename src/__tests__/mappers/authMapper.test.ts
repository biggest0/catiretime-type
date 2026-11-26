import { describe, expect, it } from 'vitest';

import { mapDTOtoAuthUser } from '@/mappers/authMapper';

const dto = { id: 'u1', email: 'cat@example.com' };

describe('mapDTOtoAuthUser', () => {
	it.each([true, false])('keeps email_verified %s as emailVerified', (flag) => {
		expect(mapDTOtoAuthUser({ ...dto, email_verified: flag })).toStrictEqual({
			...dto,
			emailVerified: flag,
		});
	});

	it('leaves emailVerified out when the backend sent no flag', () => {
		// unknown, not false: an older backend says nothing either way
		expect(mapDTOtoAuthUser(dto)).toStrictEqual(dto);
	});
});
