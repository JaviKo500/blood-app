/** How long the app may stay in the background and still come back open. */
export const RELOCK_MS = 60_000;

/**
 * What the system answers when the phone has no fingerprint, face or code to ask for: there is
 * nothing to pass, now or on a retry.
 */
export const NO_SCREEN_LOCK: ReadonlySet<string> = new Set(['not_enrolled', 'passcode_not_set', 'not_available']);

/** What came of turning a privacy choice on or off. */
export type LockChange = 'changed' | 'cancelled' | 'no-screen-lock';

export const NO_SCREEN_LOCK_TITLE = 'El teléfono no tiene bloqueo';
export const NO_SCREEN_LOCK_MESSAGE = 'Configura una huella, tu rostro o un código en los ajustes del teléfono y vuelve a intentarlo.';
