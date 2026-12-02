/** Alla testkonton skapas på denna domän så de är lätta att känna igen och rensa. */
export const TEST_DOMAN = "test.rodret.local";

export function arTestkonto(epost: string | null | undefined): boolean {
  return !!epost && epost.endsWith(`@${TEST_DOMAN}`);
}
