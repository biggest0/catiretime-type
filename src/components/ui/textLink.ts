/**
 * The classes of a link inside a line of text ("Forgot password?",
 * "Back to login"): the link colour, and underlined, since colour alone
 * isn't a cue (WCAG 1.4.1). Give them to a `Link` or `<a>`:
 * `<Link to={…} className={TEXT_LINK}>`. A link that should look like a
 * button takes `buttonVariants()` instead.
 */
export const TEXT_LINK = 'text-brand underline underline-offset-4';
