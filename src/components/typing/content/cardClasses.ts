/**
 * The look of a card in Browse's lists (plan 12.5i; owner, after 12.5i-1:
 * "the 2 sections news and quotes the layout and font sizes are different,
 * it should be consistent. I think the font size of the news cards is
 * good"), one for every section's cards, so they never drift apart: the
 * card's room (the roomier spacing, owner: "the cards feel a bit
 * cramped"), its title (18 px), its body (16 px, the body text's grey),
 * and two blocks (owner: "that way we can have clear blocks of title and
 * text"): a small line sits tight under what it describes, and the body
 * stands apart from the title's block.
 */
export const CARD_CLASSES = {
	/** The card: a line above it, 28 px above and below. */
	card: 'border-t border-border-subtle py-7',
	/** Its title: an article's, a quote's work. */
	title: 'text-lg text-foreground',
	/**
	 * A small line tight under what it describes, 4 px: an article's
	 * category and date under its title, a quote's tags and author under it.
	 */
	small: 'mt-1',
	/** Its body's text: an article's summary, a quote. */
	body: 'text-foreground-secondary',
	/** The body, 16 px under the title's block. */
	bodyGap: 'mt-4',
	/** Type This, at the card's start: 24 px under the rest. */
	action: 'mt-6',
} as const;
