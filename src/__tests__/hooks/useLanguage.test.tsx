import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { useLanguage } from '@/hooks/useLanguage';
import i18n from '@/i18n/config';
import { DEFAULT_LANGUAGE } from '@/i18n/languages';

afterEach(async () => {
	await i18n.changeLanguage('en');
	// after the language reset, which saves 'en' again
	localStorage.clear();
});

describe('useLanguage', () => {
	it('gives the current language, and follows a change', async () => {
		const { result } = renderHook(() => useLanguage());
		expect(result.current).toBe('en');

		await act(() => i18n.changeLanguage('fr'));

		expect(result.current).toBe('fr');
	});

	it('gives the default language for one the app does not support', async () => {
		await i18n.changeLanguage('de');

		const { result } = renderHook(() => useLanguage());

		expect(result.current).toBe(DEFAULT_LANGUAGE);
	});
});
