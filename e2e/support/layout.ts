import type { Locator } from '@playwright/test';

/**
 * The space between two elements, one above the other.
 *
 * @param upper - The element above.
 * @param lower - The element below.
 * @returns The distance in pixels from the upper one's bottom to the lower
 *   one's top.
 */
export async function spaceBetween(
	upper: Locator,
	lower: Locator
): Promise<number> {
	const top = await upper.boundingBox();
	const bottom = await lower.boundingBox();
	if (!top || !bottom) throw new Error('An element is not shown');
	return Math.round(bottom.y - (top.y + top.height));
}
