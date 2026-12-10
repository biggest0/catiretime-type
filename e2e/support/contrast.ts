// WCAG's contrast ratio between two colours as the browser reports them, for
// the specs that check what is drawn (focus.spec.ts: the focus ring;
// styles.spec.ts: the main button's text).

/**
 * How bright a colour is, from 0 (black) to 1 (white): WCAG's "relative
 * luminance".
 *
 * @param rgb - A colour as the browser reports it, e.g. `rgb(180, 83, 9)`.
 * @returns Its luminance.
 */
function luminance(rgb: string): number {
	const [red, green, blue] = (rgb.match(/[\d.]+/g) ?? []).map((value) => {
		const channel = Number(value) / 255;
		return channel <= 0.04045
			? channel / 12.92
			: ((channel + 0.055) / 1.055) ** 2.4;
	});
	return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

/**
 * WCAG's contrast ratio between two colours, from 1 (the same) to 21.
 *
 * @param first - One colour, as `rgb(…)`.
 * @param second - The other.
 * @returns The ratio, e.g. `5.02` for the light theme's ring on white.
 */
export function contrast(first: string, second: string): number {
	const [lighter, darker] = [luminance(first), luminance(second)].sort(
		(a, b) => b - a
	);
	return (lighter + 0.05) / (darker + 0.05);
}
