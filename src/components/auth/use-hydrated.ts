import { useSyncExternalStore } from "react";

const noopSubscribe = () => () => {};

/**
 * False during server render and before React has taken over the page, true afterwards.
 * Auth forms disable their submit button until then, so an early click can never fall back
 * to a native form submit (which would put the email and password in the URL).
 */
export function useHydrated() {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}
