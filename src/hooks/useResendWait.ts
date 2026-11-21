import { useCallback, useEffect, useState } from 'react';

/** How long to wait after an email went out before offering another. */
const RESEND_WAIT_MS = 30_000;

/**
 * The wait between two emails sent on request (a verification link, a
 * reset link), so a visitor who clicks again at once doesn't get a pile of
 * emails. The buttons that resend use it to count down and to ignore
 * clicks until it's over.
 *
 * The seconds left are worked out from the clock, not counted down one per
 * timer tick: a phone pauses a background tab's timers while the visitor
 * reads their email, and a tick-by-tick count would resume where it
 * stopped.
 *
 * @param justSent - An email went out a moment ago: start with the wait.
 * @returns `secondsLeft` (0 once the wait is over), `isWaiting`, and
 *   `startWait()`, which starts a new wait from now (call it when an email
 *   has gone out).
 */
export function useResendWait(justSent = false) {
	// when the wait ends (0: no wait), and the time the hook last looked at
	const [endsAt, setEndsAt] = useState(() =>
		justSent ? Date.now() + RESEND_WAIT_MS : 0
	);
	const [now, setNow] = useState(() => Date.now());

	const secondsLeft = Math.max(0, Math.ceil((endsAt - now) / 1000));
	const isWaiting = secondsLeft > 0;

	// while waiting, look at the clock every second, which redraws the count
	useEffect(() => {
		if (!isWaiting) return;
		const timer = setInterval(() => setNow(Date.now()), 1000);
		return () => clearInterval(timer);
	}, [isWaiting]);

	const startWait = useCallback(() => {
		const startedAt = Date.now();
		setEndsAt(startedAt + RESEND_WAIT_MS);
		setNow(startedAt);
	}, []);

	return { secondsLeft, isWaiting, startWait };
}
