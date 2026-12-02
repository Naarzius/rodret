/** Presentation only; the database remains the authority for every write. */
export function kanHanteraPipen(enhetId: string | null, arChef: boolean, visaSom: boolean): boolean {
  return !visaSom && (enhetId === null || arChef);
}