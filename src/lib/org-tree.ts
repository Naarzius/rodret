// Hjälpare för att sortera organisationsenheter i korrekt trädordning
// (djupet-först: förälder följt av sina barn), istället för platt per nivå.

export type OrgNodeLike = {
  id: string;
  namn: string;
  parent_id?: string | null;
  niva?: number | null;
  sortering?: number | null;
};

/**
 * Returnerar listan sorterad i hierarkisk ordning.
 * Noder vars förälder saknas i listan behandlas som rötter (så filtrerade
 * listor, t.ex. behörighetsfiltrerade, fortfarande visas korrekt).
 */
export function sorteraHierarkiskt<T extends OrgNodeLike>(list: T[]): T[] {
  const byId = new Map(list.map((o) => [o.id, o]));
  const barn = new Map<string, T[]>();
  const rotter: T[] = [];

  for (const o of list) {
    const pid = o.parent_id ?? null;
    if (pid && byId.has(pid)) {
      const arr = barn.get(pid) ?? [];
      arr.push(o);
      barn.set(pid, arr);
    } else {
      rotter.push(o);
    }
  }

  const cmp = (a: T, b: T) =>
    (a.sortering ?? 0) - (b.sortering ?? 0) || a.namn.localeCompare(b.namn, "sv");

  const ut: T[] = [];
  const walk = (nodes: T[]) => {
    for (const n of [...nodes].sort(cmp)) {
      ut.push(n);
      const c = barn.get(n.id);
      if (c?.length) walk(c);
    }
  };
  walk(rotter);
  return ut;
}

/** Indrag i px baserat på nivå (eller djup i den filtrerade listan). */
export function orgIndent(niva?: number | null, bas = 1): number {
  return Math.max(0, (niva ?? bas) - bas) * 14;
}
