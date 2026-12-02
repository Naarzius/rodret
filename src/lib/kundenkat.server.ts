import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import type { KundenkatSvar } from "./kundenkat.functions";

type Rad = {
  kpi_id: string; niva: "bolag" | "forvaltningsomrade"; enhet_id: string | null; ar: number;
  period: string | null; varde: number; benchmark: number | null; antal_svar: number | null;
  kalla: "kundenkat"; kommentar: null;
};

type Obj = Record<string, unknown>;
const arObj = (x: unknown): x is Obj => !!x && typeof x === "object" && !Array.isArray(x);

function tal(x: unknown): number | null {
  if (typeof x === "number" && Number.isFinite(x)) return x;
  if (typeof x === "string") {
    const n = Number(x.replace("%", "").replace(",", ".").trim());
    return Number.isFinite(n) ? n : null;
  }
  return null;
}
const forsta = (o: Obj, nycklar: string[]) => {
  for (const k of nycklar) if (o[k] !== undefined && o[k] !== null) return o[k];
  return undefined;
};
const norm = (s: string) => s.toLowerCase().replace(/[\s\-–:]+/g, " ").trim();

/** "2608" eller "2026" eller "2026-08" -> år. */
function arFranPeriod(p: string | null, fallback: number): number {
  if (!p) return fallback;
  const m4 = p.match(/(20\d{2})/);
  if (m4) return Number(m4[1]);
  const kort = p.match(/^(\d{2})\d{2}$/);
  return kort ? 2000 + Number(kort[1]) : fallback;
}

type Punkt = { period: string | null; varde: number; benchmark: number | null; antal_svar: number | null };

function punkt(o: Obj): Punkt | null {
  const v = tal(forsta(o, ["resultat_procent", "varde", "resultat", "value", "andel", "procent", "index", "nki", "nps"]));
  if (v == null) return null;
  const p = forsta(o, ["period", "matning", "mätning", "ar", "år", "datum"]);
  return {
    period: p == null ? null : String(p),
    varde: v,
    benchmark: tal(forsta(o, ["benchmark_procent", "benchmark", "jamforelse", "jämförelse", "snitt", "branschsnitt"])),
    antal_svar: tal(forsta(o, ["antal_svar", "antalSvar", "svar", "n"])),
  };
}

/** Plocka ut hela serien för ett block (senaste värdet + ev. historik). */
function serieFran(o: Obj): Punkt[] {
  const ut: Punkt[] = [];
  const hist = forsta(o, ["serie", "historik", "series", "trend"]);
  if (Array.isArray(hist)) for (const h of hist) if (arObj(h)) { const p = punkt(h); if (p) ut.push(p); }
  const senaste = punkt(o);
  if (senaste && !ut.some((x) => x.period === senaste.period)) ut.push(senaste);
  return ut;
}

/** Fyll i periodkod från svarets toppnivå och lägg till föregående mätning utifrån förändringen. */
function medPeriod(pkt: Punkt[], fraga: Obj, rot: unknown): Punkt[] {
  const per = arObj(rot) && arObj(rot["period"]) ? rot["period"] : null;
  const kod = per ? String(per["kod"] ?? "") : "";
  if (!kod) return pkt;
  const ut = pkt.map((p) => (p.period ? p : { ...p, period: kod }));
  const diff = tal(fraga["forandring_procentenheter"]);
  const senaste = ut.find((p) => p.period === kod);
  if (senaste && diff != null && /^\d{4}$/.test(kod)) {
    let yy = Number(kod.slice(0, 2)), mm = Number(kod.slice(2)) - 1;
    if (mm < 1) { mm = 12; yy -= 1; }
    const forra = `${String(yy).padStart(2, "0")}${String(mm).padStart(2, "0")}`;
    if (!ut.some((p) => p.period === forra))
      ut.unshift({ period: forra, varde: Math.round((senaste.varde - diff) * 10) / 10, benchmark: null, antal_svar: null });
  }
  return ut;
}

/** Leta rekursivt efter objekt vars frågetext matchar nyckeln. */
function hittaFraga(rot: unknown, nyckel: string): Obj | null {
  const mal = norm(nyckel);
  const stack: unknown[] = [rot];
  while (stack.length) {
    const x = stack.pop();
    if (Array.isArray(x)) { stack.push(...x); continue; }
    if (!arObj(x)) continue;
    const text = forsta(x, ["fraga", "fråga", "text", "namn", "question", "rubrik"]);
    if (typeof text === "string" && norm(text) === mal) return x;
    stack.push(...Object.values(x));
  }
  return null;
}

function hittaBlock(rot: unknown, namn: string[]): Obj | null {
  const stack: unknown[] = [rot];
  while (stack.length) {
    const x = stack.pop();
    if (Array.isArray(x)) { stack.push(...x); continue; }
    if (!arObj(x)) continue;
    for (const [k, v] of Object.entries(x)) if (namn.includes(k.toLowerCase()) && arObj(v)) return v;
    stack.push(...Object.values(x));
  }
  return null;
}

function indexPunkter(block: Obj | null, falt: "nki" | "nps"): Punkt[] {
  if (!block) return [];
  const v = block[falt];
  if (arObj(v)) return serieFran(v);
  const n = tal(v);
  if (n == null) return [];
  const p = forsta(block, ["period", "matning", "ar"]);
  return [{ period: p == null ? null : String(p), varde: n, benchmark: null, antal_svar: tal(forsta(block, ["antal_svar", "antalSvar"])) }];
}

/** Kör hela hämtningen från kundenkäten med given databasklient. */
export async function korKundenkatHamtning(sb: SupabaseClient<Database>): Promise<KundenkatSvar> {
    const bas = process.env["SURVEY_API_URL"];
    const nyckel = process.env["SURVEY_API_KEY"];
    if (!bas || !nyckel) return { ok: false, saknarKoppling: true, fel: "Kopplingen till Enkätkällan är inte på plats än." };

    const [{ data: kpier }, { data: profiler }] = await Promise.all([
      sb.from("hallbarhets_kpi").select("id, enkat_nyckel").not("enkat_nyckel", "is", null),
      sb.from("enhet_omradesprofil").select("enhet_id, omradesnamn"),
    ]);
    const kpiLista = (kpier ?? []) as { id: string; enkat_nyckel: string }[];
    const iAr = new Date().getFullYear();
    const rader: Rad[] = [];
    const missade: string[] = [];
    let bolagKlart = false;

    const lagg = (kpiId: string, niva: Rad["niva"], enhetId: string | null, pkt: Punkt[]) => {
      for (const p of pkt)
        rader.push({
          kpi_id: kpiId, niva, enhet_id: enhetId, ar: arFranPeriod(p.period, iAr),
          period: p.period && /^\d{4}$/.test(p.period) && !/^20\d{2}$/.test(p.period) ? p.period : null,
          varde: p.varde, benchmark: p.benchmark, antal_svar: p.antal_svar == null ? null : Math.round(p.antal_svar),
          kalla: "kundenkat", kommentar: null,
        });
    };

    for (const prof of profiler ?? []) {
      let data: unknown;
      try {
        const url = `${bas.replace(/\/$/, "")}/api/public/rodret?verktyg=kundroster&omrade=${encodeURIComponent(prof.omradesnamn)}`;
        const res = await fetch(url, { headers: { "x-rodret-nyckel": nyckel } });
        if (!res.ok) throw new Error(String(res.status));
        data = await res.json();
      } catch (e) {
        console.error("Kundenkät", prof.omradesnamn, e);
        missade.push(prof.omradesnamn);
        continue;
      }
      const kundindex = hittaBlock(data, ["kundindex"]);
      for (const k of kpiLista) {
        if (k.enkat_nyckel === "NKI" || k.enkat_nyckel === "NPS") {
          lagg(k.id, "forvaltningsomrade", prof.enhet_id, indexPunkter(kundindex, k.enkat_nyckel.toLowerCase() as "nki" | "nps"));
        } else {
          const f = hittaFraga(data, k.enkat_nyckel);
          if (f) lagg(k.id, "forvaltningsomrade", prof.enhet_id, medPeriod(serieFran(f), f, data));
        }
      }
      if (!bolagKlart) {
        const bolaget = hittaBlock(data, ["bolaget", "bolag"]);
        if (bolaget) {
          bolagKlart = true;
          for (const k of kpiLista)
            if (k.enkat_nyckel === "NKI" || k.enkat_nyckel === "NPS")
              lagg(k.id, "bolag", null, indexPunkter(bolaget, k.enkat_nyckel.toLowerCase() as "nki" | "nps"));
        }
      }
    }

    // Ta bort dubbletter inom samma hämtning innan upsert.
    const unika = new Map<string, Rad>();
    for (const r of rader) unika.set([r.kpi_id, r.niva, r.enhet_id, r.ar, r.period].join("|"), r);
    const lista = [...unika.values()];
    if (lista.length) {
      const { error } = await sb.from("hallbarhets_kpi_varde").upsert(lista, { onConflict: "kpi_id,niva,enhet_id,ar,period,grupp" });
      if (error) {
        console.error("Kundenkät upsert", error);
        return { ok: false, fel: "Värdena kunde inte sparas. Har du behörighet att lägga in hållbarhetsvärden?" };
      }
    }
    return { ok: true, uppdaterade: lista.length, omraden: (profiler?.length ?? 0) - missade.length, missade };
}
