import type { Delomrade } from "./delomraden";

export function kanRedigeraDelomradesMal(
  enhetBehorighet: boolean,
  userId: string | undefined,
  enhetId: string | null | undefined,
  delomradeId: string | null | undefined,
  delomraden: Delomrade[],
): boolean {
  if (!enhetId) return false;
  if (enhetBehorighet) return true;
  return !!userId && !!delomradeId && delomraden.some((d) =>
    d.id === delomradeId && d.enhet_id === enhetId && d.ansvarig_user_id === userId,
  );
}

export function grupperaDelomradesMal<T extends { delomrade_id?: string | null }>(mal: T[], delomraden: Delomrade[]) {
  const grupper = delomraden.map((d) => ({ id: d.id, namn: d.namn, mal: mal.filter((m) => m.delomrade_id === d.id) }));
  const ids = new Set(delomraden.map((d) => d.id));
  grupper.push({ id: "ovriga", namn: "Övriga mål", mal: mal.filter((m) => !m.delomrade_id || !ids.has(m.delomrade_id)) });
  return grupper;
}