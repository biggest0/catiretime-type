import type { UserDTO } from '@/types/authDto';
import type { AuthUser } from '@/types/authTypes';

/**
 * Turns the backend's user into the app's.
 *
 * @param dto - The user as the backend sent it, already checked.
 * @returns The app's user, e.g. `{ id, email, emailVerified: false }`.
 *   `emailVerified` is left out when the backend didn't say.
 */
export function mapDTOtoAuthUser(dto: UserDTO): AuthUser {
	const user: AuthUser = { id: dto.id, email: dto.email };
	if (dto.email_verified !== undefined) user.emailVerified = dto.email_verified;
	return user;
}
