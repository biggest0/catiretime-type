import { APP_ID } from '@/constants/site';
import { apiSlice } from '@/store/api/apiSlice';

/**
 * The auth calls that need a session. They go through RTK Query, whose
 * wrapper (`apiSlice`) refreshes an expired access cookie and asks again,
 * so a visitor who has been on a page for more than 15 minutes isn't
 * refused. The calls that need no session stay in `authApi.ts`: those that
 * start or end one (the session store makes them itself), and those that
 * carry their own proof, like the emailed link's token, whose 401 is about
 * the link, not the session.
 *
 * Errors come out of `.unwrap()` as RTK Query's own objects:
 * `authErrorMessage(t, error, 'signedIn')` reads them.
 */
export const authEndpoints = apiSlice.injectEndpoints({
	endpoints: (build) => ({
		/**
		 * Emails the signed-in account a new verification link. The request
		 * names this app (`app`), so the link opens this app, not Çatire Time.
		 */
		resendVerification: build.mutation<{ message: string }, void>({
			query: () => ({
				url: '/auth/user/resend-verification',
				method: 'POST',
				body: { app: APP_ID },
			}),
		}),
	}),
});

export const { useResendVerificationMutation } = authEndpoints;
