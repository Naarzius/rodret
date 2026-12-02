/** A display name never establishes identity; only the selected account does. */
export function aktivitetsansvar(a: { ansvarig: string; ansvarig_user_id?: string | null }) {
  const id = a.ansvarig_user_id ?? null;
  return { ansvarig: id ? a.ansvarig.trim() || null : null, ansvarig_user_id: id };
}

/** AI supplies activity wording, never a person's assignment. Whitelist fields. */
export function aktivitetsforslagUtanAnsvar(a: {
  titel: string;
  beskrivning: string;
  forslag_ansvarig?: string;
  ansvarig_user_id?: string | null;
}) {
  return { titel: a.titel, beskrivning: a.beskrivning, ansvarig: "", ansvarig_user_id: null, deadline: "" };
}