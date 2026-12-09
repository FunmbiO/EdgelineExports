// A visitor's answer to the analytics prompt. Stored on their own device only;
// nothing is sent anywhere until they accept.

export const CONSENT_KEY = "edgeline-consent";

export type ConsentChoice = "granted" | "denied";

type ReadableStorage = Pick<Storage, "getItem">;
type WritableStorage = Pick<Storage, "setItem">;

function browserStorage(): Storage | undefined {
  try {
    return typeof window === "undefined" ? undefined : window.localStorage;
  } catch {
    // Accessing localStorage can itself throw (blocked site data).
    return undefined;
  }
}

/** The saved answer, or null when the visitor has not answered (or storage is blocked). */
export function readConsent(storage: ReadableStorage | undefined = browserStorage()): ConsentChoice | null {
  try {
    const value = storage?.getItem(CONSENT_KEY);
    return value === "granted" || value === "denied" ? value : null;
  } catch {
    return null;
  }
}

export function writeConsent(
  choice: ConsentChoice,
  storage: WritableStorage | undefined = browserStorage(),
): void {
  try {
    storage?.setItem(CONSENT_KEY, choice);
  } catch {
    // Blocked storage: the choice applies to this page view only.
  }
}

/** Fired by the footer's "Cookie settings" button to reopen the prompt. */
export const CONSENT_REOPEN_EVENT = "edgeline:consent-reopen";
