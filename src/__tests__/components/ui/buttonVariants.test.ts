import { describe, expect, it } from 'vitest';

import { buttonVariants } from '@/components/ui/buttonVariants';

/**
 * @param classes - A class string.
 * @returns Its classes, one per item.
 */
const classList = (classes: string) => classes.split(' ');

describe('buttonVariants', () => {
	it('keeps the outline border when used alone, as on a link', () => {
		const classes = classList(buttonVariants({ variant: 'outline' }));

		expect(classes).toContain('border-border');
		// both set the border colour, and the built CSS would pick this one
		expect(classes).not.toContain('border-transparent');
	});

	it("draws the main button's hover with the hover token (K16)", () => {
		// the token tokenContrast.test.ts checks white text on; a translucent
		// fill (bg-primary/80) shows the page through it, and on Classic's
		// amber-700 that was 3.53:1
		const classes = classList(buttonVariants());

		expect(classes).toContain('hover:bg-primary-hover');
		expect(classes.some((name) => name.startsWith('hover:bg-primary/'))).toBe(
			false
		);
	});

	it("keeps the filled buttons' border transparent", () => {
		expect(classList(buttonVariants())).toContain('border-transparent');
	});

	it.each([
		'default',
		'outline',
		'secondary',
		'ghost',
		'destructive',
		'link',
	] as const)(
		'looks unavailable while marked aria-disabled, its text still readable: %s (owner BO, BX)',
		(variant) => {
			// a button kept focusable while it waits or sends ("Resend in
			// 30 Seconds"): the recipe gives the look, so no page has to remember
			// it. A grey fill with body text, a pair tokenContrast.test.ts
			// checks; never a lowered opacity, which fades the text and the
			// focus ring with the fill (2.1:1 at half opacity). In forced
			// colours the grey is replaced, so the text takes GrayText there
			const classes = classList(buttonVariants({ variant }));

			expect(classes).toEqual(
				expect.arrayContaining([
					'aria-disabled:bg-muted',
					'aria-disabled:text-foreground-secondary',
					'forced-colors:aria-disabled:text-[color:GrayText]',
					'aria-disabled:cursor-not-allowed',
				])
			);
			expect(
				classes.some((name) => name.startsWith('aria-disabled:opacity'))
			).toBe(false);
		}
	);

	it.each([
		'default',
		'outline',
		'secondary',
		'ghost',
		'destructive',
		'link',
	] as const)(
		'leaves capitals, letter spacing and text size to the style: %s (plan 3.2b)',
		(variant) => {
			// the style's utilities survive the class merge, which drops a
			// class it takes for a rival of another (a text size for a colour)
			const classes = classList(buttonVariants({ variant }));

			expect(classes).toEqual(
				expect.arrayContaining(['label-case', 'label-size', 'button-tracking'])
			);
			expect(classes).not.toContain('uppercase');
		}
	);

	it("lets extra classes win over the recipe's", () => {
		const classes = classList(
			buttonVariants({ size: 'sm', className: 'h-12' })
		);

		expect(classes).toContain('h-12');
		expect(classes).not.toContain('h-9');
	});
});
