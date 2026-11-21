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

	it("keeps the filled buttons' border transparent", () => {
		expect(classList(buttonVariants())).toContain('border-transparent');
	});

	it("lets extra classes win over the recipe's", () => {
		const classes = classList(
			buttonVariants({ size: 'sm', className: 'h-12' })
		);

		expect(classes).toContain('h-12');
		expect(classes).not.toContain('h-9');
	});
});
