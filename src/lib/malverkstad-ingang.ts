/** Discovery only; write access stays with the existing goal permission. */
export function visaMalverkstadIngang(farRegistrera: boolean, accessibleEnhetIds: ReadonlySet<string>): boolean {
  return farRegistrera || accessibleEnhetIds.size > 0;
}