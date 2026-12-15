import { NAV_SECTIONS } from '@/constants/navigation';
import { useAuth } from '@/hooks/useAuth';

/**
 * The sections this visitor sees, in `NAV_SECTIONS` order: all of them once
 * signed in, the others without those marked `signedInOnly` (plan 7.2e).
 * The section bar and the phone menu both read it, so the two never list
 * different sections. It follows a sign-in or sign-out at once.
 *
 * It decides what's shown only: the page behind a hidden link has its own
 * guard (`RequireAuth`), and the backend checks every request.
 *
 * @returns The visible sections, e.g. Type and Browse when signed out.
 */
export function useNavSections() {
	const { isAuthenticated } = useAuth();

	return NAV_SECTIONS.filter(
		({ signedInOnly }) => isAuthenticated || !signedInOnly
	);
}
