// The auth shapes as the backend sends them (snake_case). Only `api/` and
// `mappers/` use them: components, hooks and pages use `authTypes.ts`, and an
// ESLint rule stops them importing a `*Dto` file.

/**
 * The user in the backend's answers to register, login, refresh and the
 * Google exchange. `email_verified` is missing from a backend older than the
 * flag.
 */
export interface UserDTO {
	id: string;
	email: string;
	email_verified?: boolean;
}
