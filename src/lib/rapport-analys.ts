import type { Period } from "@/lib/types";
import type { Organisationsenhet } from "@/lib/data";

/** Föregående period i uppföljningscykeln. Budget har ingen. */
export function foregaendePeriod(period: Period): Period | null {
  switch (period) {
    case "Budget":
      return null;
    case "T1":
      return "Budget";
    case "T2":
      return "T1";
    case "T3":
      return "T2";
    case "Bokslut":
      return "T3";
    default:
      return null;
  }
}

/** Bygg en läsbar brödsmula från roten ner till en enhet: "Organisationen › Fastighet › Förvaltning Väst". */
export function byggBrodsmula(
  enhetId: string,
  orgs: Organisationsenhet[],
): string[] {
  const byId = new Map(orgs.map((o) => [o.id, o]));
  const path: string[] = [];
  let cur = byId.get(enhetId);
  while (cur) {
    path.unshift(cur.namn);
    cur = cur.parent_id ? byId.get(cur.parent_id) : undefined;
  }
  return path;
}

export type StatusStats = { total: number; gron: number; gul: number; rod: number; ingen: number };

export function beraknaStats(
  mal: { id: string }[],
  uppfMap: Map<string, { status: string }>,
): StatusStats {
  const s: StatusStats = { total: 0, gron: 0, gul: 0, rod: 0, ingen: 0 };
  for (const m of mal) {
    s.total++;
    const st = uppfMap.get(m.id)?.status ?? "ingen";
    if (st === "gron" || st === "gul" || st === "rod" || st === "ingen") s[st]++;
  }
  return s;
}

/** Cellstatus i heatmap: värsta färgen som förekommer i cellen. */
export function varstaStatus(mal: { id: string }[], uppfMap: Map<string, { status: string }>): "rod" | "gul" | "gron" | "ingen" {
  let harRod = false,
    harGul = false,
    harGron = false;
  for (const m of mal) {
    const s = uppfMap.get(m.id)?.status ?? "ingen";
    if (s === "rod") harRod = true;
    else if (s === "gul") harGul = true;
    else if (s === "gron") harGron = true;
  }
  if (harRod) return "rod";
  if (harGul) return "gul";
  if (harGron) return "gron";
  return "ingen";
}

export type ExecSummary = {
  totalt: number;
  paVagText: string; // "12 av 18 mål på väg"
  ekonomiText: string; // t.ex. "Ekonomi: kommentar finns" eller "Ej kommenterad"
  riskerText: string; // t.ex. "2 mål riskerar att inte nås"
  garBra: string[]; // upp till 3 punkter (mål med grön status + kort kommentar)
  oroar: string[]; // upp till 3 punkter (röda mål)
  osakra: string[]; // upp till 3 punkter (gula mål)
};

/** Enkel auto-narrativ baserat på uppföljningsdata. */
export function beraknaExecSummary(
  mal: {
    id: string;
    titel: string;
    enhet_id: string;
  }[],
  uppfMap: Map<string, { status: string; kommentar?: string | null }>,
  enhetById: Map<string, { namn: string }>,
  hasEkonomikommentar: boolean,
): ExecSummary {
  const stats = beraknaStats(mal, uppfMap);
  const paVagText = stats.total > 0 ? `${stats.gron} av ${stats.total} mål på väg` : "Inga mål registrerade";
  const riskerText =
    stats.rod > 0
      ? `${stats.rod} mål riskerar att inte nås`
      : stats.gul > 0
        ? `${stats.gul} mål osäkra`
        : "Inga akuta risker flaggade";

  const pick = (status: string, max = 3) =>
    mal
      .filter((m) => (uppfMap.get(m.id)?.status ?? "ingen") === status)
      .slice(0, max)
      .map((m) => {
        const enhet = enhetById.get(m.enhet_id)?.namn ?? "";
        return `${m.titel}${enhet ? ` (${enhet})` : ""}`;
      });

  return {
    totalt: stats.total,
    paVagText,
    ekonomiText: hasEkonomikommentar ? "Kommenterad" : "Ej kommenterad",
    riskerText,
    garBra: pick("gron"),
    oroar: pick("rod"),
    osakra: pick("gul"),
  };
}

export type TrendDelta = { deltaGron: number; deltaRod: number };

/** Skillnad i grön/röd-antal mellan aktuell och föregående period för ett urval mål. */
export function beraknaTrend(
  mal: { id: string }[],
  nu: Map<string, { status: string }>,
  fore: Map<string, { status: string }>,
): TrendDelta {
  let ng = 0,
    nr = 0,
    fg = 0,
    fr = 0;
  for (const m of mal) {
    const a = nu.get(m.id)?.status;
    const b = fore.get(m.id)?.status;
    if (a === "gron") ng++;
    if (a === "rod") nr++;
    if (b === "gron") fg++;
    if (b === "rod") fr++;
  }
  return { deltaGron: ng - fg, deltaRod: nr - fr };
}
