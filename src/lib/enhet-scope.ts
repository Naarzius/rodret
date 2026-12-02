/** Display scope only; database policies remain the authorization boundary. */
export function inomEnhetsvy(enhetId: string | null | undefined, scopedEnhetIds: ReadonlySet<string>): boolean {
  return !!enhetId && scopedEnhetIds.has(enhetId);
}