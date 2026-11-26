import { cn } from '@/lib/utils';

interface FormErrorProps {
	message?: string | null;
	className?: string;
}

/**
 * The error of a whole form, such as a refused sign-in: what `TextField`'s
 * `error` is for one field. `role="alert"` makes screen readers read it out
 * when it appears, since nothing else tells them the submit failed.
 *
 * Render it always and pass the message when there is one:
 * `<FormError message={error} />`.
 *
 * @param props.message - What went wrong, already translated; `null`,
 *   `undefined` or `''` while nothing has.
 * @param props.className - Extra classes, e.g. a margin that should exist
 *   only while there's a message.
 * @returns The message, or nothing.
 */
export function FormError({ message, className }: FormErrorProps) {
	if (!message) return null;

	return (
		<p role="alert" className={cn('text-sm text-destructive', className)}>
			{message}
		</p>
	);
}
