export const ENKAT_HELA_ORG = "Hela organisationen";
export const ENKAT_OMRADEN = ["Exempelområde A", "Exempelområde B", "Exempelområde C", "Exempelområde D", "Exempelområde E", "Exempelområde F"] as const;

/** Same source selection for questions and summaries; never send an aggregate as an area. */
export async function lasEnkatUnderlag(
  omrade: string,
  las: (omrade: string) => Promise<unknown>,
): Promise<unknown> {
  if (omrade !== ENKAT_HELA_ORG) return las(omrade);
  const resultat = await Promise.allSettled(ENKAT_OMRADEN.map((o) => las(o)));
  const per: Record<string, unknown> = {};
  resultat.forEach((r, i) => {
    if (r.status === "fulfilled") per[ENKAT_OMRADEN[i]] = r.value;
  });
  // Never silently label a partial set as all of Organisationen.
  const fel = resultat.find((r) => r.status === "rejected");
  if (fel?.status === "rejected") throw fel.reason;
  return { hela_org_alla_omraden: per };
}

export function nyaEnkatTeman<T extends { titel: string }>(teman: T[], befintliga: string[]): T[] {
  const sedda = new Set(befintliga.map((t) => t.trim().toLocaleLowerCase("sv")));
  return teman.filter((t) => {
    const nyckel = t.titel.trim().toLocaleLowerCase("sv");
    if (!nyckel || sedda.has(nyckel)) return false;
    sedda.add(nyckel);
    return true;
  });
}