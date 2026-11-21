import { describe, expect, it } from 'vitest';

import { emailFromResetPageState } from '@/utils/auth/passwordReset';

describe('emailFromResetPageState', () => {
	it('reads the email the login page passed on', () => {
		expect(emailFromResetPageState({ email: 'cat@example.com' })).toBe(
			'cat@example.com'
		);
	});

	it.each([
		['no state', null],
		['state from another page', { from: '/somewhere' }],
		['an email that is not text', { email: 42 }],
	])('gives an empty field for %s', (_label, state) => {
		expect(emailFromResetPageState(state)).toBe('');
	});
});
