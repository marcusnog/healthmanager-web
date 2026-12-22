const ATTEMPT_KEY = "healthmanager.subscription-signup.attempt";
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function getSignupAttemptId(): string | undefined {
  if (typeof window === "undefined" || typeof window.crypto?.randomUUID !== "function") return undefined;
  try {
    const previous = window.sessionStorage.getItem(ATTEMPT_KEY);
    if (previous && uuidPattern.test(previous)) return previous;
    const attemptId = window.crypto.randomUUID();
    window.sessionStorage.setItem(ATTEMPT_KEY, attemptId);
    return attemptId;
  } catch {
    return window.crypto.randomUUID();
  }
}

export function clearSignupAttemptId() {
  if (typeof window === "undefined") return;
  try { window.sessionStorage.removeItem(ATTEMPT_KEY); } catch { /* Browser storage may be disabled. */ }
}
