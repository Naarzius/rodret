/** The assessment belongs to the submitted draft, not subsequent edits. */
export function malfeedbackSnapshot(underlag: {
  titel: string;
  beskrivning: string;
  hurVetVi: string;
  affarsmal?: unknown;
  malomrade?: unknown;
  berorAven?: string[];
  nyckeltal?: unknown[];
  aktiviteter?: unknown[];
}): string {
  return JSON.stringify({
    ...underlag,
    berorAven: [...(underlag.berorAven ?? [])].sort(),
    nyckeltal: underlag.nyckeltal ?? [],
    aktiviteter: underlag.aktiviteter ?? [],
  });
}