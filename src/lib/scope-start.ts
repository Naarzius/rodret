export type ScopeValue =
  | { mode: "org" }
  | { mode: "enhet"; enhetId: string };

/** New sign-ins and Visa som start at home; navigation and refresh retain scope. */
export function initialScope(
  homeId: string | null | undefined,
  validStored: ScopeValue | null,
  isImpersonating: boolean,
  isNewLogin = false,
): ScopeValue {
  const home: ScopeValue = homeId ? { mode: "enhet", enhetId: homeId } : { mode: "org" };
  return isImpersonating || isNewLogin ? home : validStored ?? home;
}

export function isNewScopeLogin(currentLogin: string, storedLogin: string | null): boolean {
  return currentLogin !== storedLogin;
}