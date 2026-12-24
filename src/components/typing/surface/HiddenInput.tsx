import type { ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';

/** The textarea's props, less what this component sets itself. */
type HiddenInputProps = Omit<
	ComponentProps<'textarea'>,
	'aria-label' | 'className' | 'rows'
>;

/**
 * The typing field (plan 9.3c): a real textarea that takes the keys, spread
 * with `useTypingInput`'s props. It's invisible, 1 px at the surface's
 * corner, but a Tab stop and named for screen readers, which skip the text
 * drawn beside it (`aria-hidden`). Text 16 px: iPhones zoom the page into a
 * field whose text is smaller when it gets focus.
 *
 * @param props - The textarea's props: `useTypingInput`'s (its `ref`
 *   included) and the focus handlers.
 * @returns The textarea.
 */
export default function HiddenInput(props: HiddenInputProps) {
	const { t } = useTranslation();

	return (
		<textarea
			{...props}
			aria-label={t('TYPING.INPUT_LABEL')}
			rows={1}
			className="absolute top-0 left-0 size-px resize-none overflow-hidden p-0 text-base opacity-0"
		/>
	);
}
