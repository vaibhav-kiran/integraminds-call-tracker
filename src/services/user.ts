/** The recruiter signed in on this phone. Every call records who placed it. */
export interface Caller {
  id: string;
  name: string;
  email?: string;
}

/** Sign-in is skipped in automated tests and in builds without a Clerk key. */
export const authOff = import.meta.env.VITE_AUTH_OFF === "1" || !import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;

let current: Caller | undefined = authOff ? { id: "local", name: "Test recruiter" } : undefined;

export function setCaller(caller: Caller | undefined) {
  current = caller;
}

export function getCaller(): Caller | undefined {
  return current;
}
