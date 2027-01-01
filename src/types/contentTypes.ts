// What the kinds of text the backend serves share (handoff §22): quotes,
// then the library's passages (plan 12.3b).

/**
 * How long a text is to type, as the backend files it: worked out from its
 * characters when it's written (a quote: under 100, 100 to 249, 250 and over;
 * a passage: under 400, 400 to 899, 900 and over), never per request.
 */
export type LengthBand = 'short' | 'medium' | 'long';
