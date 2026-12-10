import { describe, expect, it } from 'vitest';

import {
	newPasswordProblems,
	PASSWORD_MAX_BYTES,
	PASSWORD_MIN_LENGTH,
	PASSWORD_RULES,
	unmetPasswordRules,
} from '@/utils/auth/passwordRules';

/** A password that meets every rule. */
const GOOD = 'Abcdefg1';

/**
 * The codes of the rules a password breaks, in the list's order.
 *
 * @param password - The password to check.
 * @returns The codes, e.g. `['PASSWORD_NEEDS_NUMBER']`; empty when it passes.
 */
const unmetCodes = (password: string) =>
	unmetPasswordRules(password).map((rule) => rule.code);

describe('passwordRules', () => {
	it("lists the backend's five rules, in the order it checks them", () => {
		// the first rule a password breaks is the code the backend answers
		// with, so the order matters as much as the rules
		expect(PASSWORD_RULES.map((rule) => rule.code)).toEqual([
			'PASSWORD_TOO_SHORT',
			'PASSWORD_TOO_LONG',
			'PASSWORD_NEEDS_UPPERCASE',
			'PASSWORD_NEEDS_LOWERCASE',
			'PASSWORD_NEEDS_NUMBER',
		]);
		expect(PASSWORD_MIN_LENGTH).toBe(8);
		// bcrypt reads no further (plan 5.2, handoff §12)
		expect(PASSWORD_MAX_BYTES).toBe(72);
	});

	// The backend's own test cases for its password check, with the code it
	// answers each one with (read from its tests on 2026-11-20).
	it.each([
		['', 'PASSWORD_TOO_SHORT'],
		['Ab1', 'PASSWORD_TOO_SHORT'],
		['Abcde1x', 'PASSWORD_TOO_SHORT'],
		['abcdefg1', 'PASSWORD_NEEDS_UPPERCASE'],
		['ABCDEFG1', 'PASSWORD_NEEDS_LOWERCASE'],
		['Abcdefgh', 'PASSWORD_NEEDS_NUMBER'],
	])('refuses %j first for the rule the backend names', (password, code) => {
		expect(unmetCodes(password)[0]).toBe(code);
	});

	it.each(['Abcdef1x', 'Abcdef1!', 'ThisIsAVeryLongPassword1'])(
		'accepts %j, as the backend does',
		(password) => {
			expect(unmetCodes(password)).toEqual([]);
		}
	);

	it('names every rule a password breaks, not only the first', () => {
		expect(unmetCodes('abc')).toEqual([
			'PASSWORD_TOO_SHORT',
			'PASSWORD_NEEDS_UPPERCASE',
			'PASSWORD_NEEDS_NUMBER',
		]);
	});

	it('counts only A to Z as capitals, as the backend does', () => {
		// the backend's check is /[A-Z]/: an accented capital isn't one
		expect(unmetCodes('Égalité1')).toEqual(['PASSWORD_NEEDS_UPPERCASE']);
	});

	// The backend's own cases for its byte limit (handoff §12, `b2c659b`,
	// read 2026-12-10), each byte count checked as the backend checks it.
	it.each([
		['Aa1' + 'x'.repeat(69), 72],
		['Aa1' + 'é'.repeat(34), 71],
		['Aa1' + '😀'.repeat(17), 71],
	])('accepts %j, %i bytes, as the backend does', (password, bytes) => {
		expect(new TextEncoder().encode(password).length).toBe(bytes);
		expect(unmetCodes(password)).toEqual([]);
	});

	it.each([
		['Aa1' + 'x'.repeat(70), 73],
		['Aa1' + 'é'.repeat(35), 73],
		['Aa1' + '😀'.repeat(18), 75],
	])('refuses %j, %i bytes, as too long', (password, bytes) => {
		expect(new TextEncoder().encode(password).length).toBe(bytes);
		expect(unmetCodes(password)).toEqual(['PASSWORD_TOO_LONG']);
	});

	it('checks the byte limit before the letter and number rules', () => {
		expect(unmetCodes('x'.repeat(80))[0]).toBe('PASSWORD_TOO_LONG');
	});

	it('counts half an emoji as the backend does', () => {
		// a lone surrogate (half of an emoji's pair) is written as U+FFFD, 3
		// bytes, by both the browser's TextEncoder and the backend's Buffer
		const half = '\uD83D';
		expect(unmetCodes('Aa1' + 'x'.repeat(66) + half)).toEqual([]);
		expect(unmetCodes('Aa1' + 'x'.repeat(67) + half)).toEqual([
			'PASSWORD_TOO_LONG',
		]);
	});

	it('counts length the way the backend does', () => {
		// both count UTF-16 units, so four emoji make eight
		expect(unmetCodes('Ab1😀😀😀')).toEqual([]);
		expect(unmetCodes('Ab1😀😀')).toEqual(['PASSWORD_TOO_SHORT']);
	});
});

describe('newPasswordProblems', () => {
	it('finds nothing wrong with a good password typed twice', () => {
		expect(newPasswordProblems(GOOD, GOOD)).toEqual({
			password: null,
			confirmation: null,
		});
	});

	it('names both empty fields at once', () => {
		expect(newPasswordProblems('', '')).toEqual({
			password: 'AUTH.NEW_PASSWORD_REQUIRED',
			confirmation: 'AUTH.CONFIRM_PASSWORD_REQUIRED',
		});
	});

	it('names a broken rule and a confirmation that differs', () => {
		expect(newPasswordProblems('abc', 'abd')).toEqual({
			password: 'AUTH.PASSWORD_RULES_UNMET',
			confirmation: 'AUTH.PASSWORDS_MISMATCH',
		});
	});

	it('names a password too long for the server', () => {
		const tooLong = 'Aa1' + 'x'.repeat(70);

		expect(newPasswordProblems(tooLong, tooLong).password).toBe(
			'AUTH.PASSWORD_RULES_UNMET'
		);
	});

	it('compares the two exactly: a space is part of a password', () => {
		expect(newPasswordProblems(GOOD, `${GOOD} `).confirmation).toBe(
			'AUTH.PASSWORDS_MISMATCH'
		);
	});
});
