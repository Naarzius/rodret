import { supabase } from "@/integrations/supabase/client";

/* ── Typer ──────────────────────────────────────────────────────────────── */

export type InternkontrollplanStatus = "utkast" | "beslutad" | "aktiv" | "avslutad";
export type RiskStatus = "identifierad" | "varderad" | "plan" | "aktiv" | "avslutad";
export type KontrollmomentFrekvens =
  | "lopande"
  | "manadsvis"
  | "kvartalsvis"
  | "halvar"
  | "arsvis"
  | "engang";
export type KontrollmomentStatus = "aktiv" | "pausad" | "avslutad";
export type RiskAtgardStatus = "planerad" | "pagaende" | "klar" | "avbruten";

export type RiskNiva = "lag" | "medium" | "hog" | "kritisk";

export const RISK_NIVA_LABEL: Record<RiskNiva, string> = {
  lag: "Låg",
  medium: "Medium",
  hog: "Hög",
  kritisk: "Kritisk",
};

export const RISK_NIVA_FARG: Record<RiskNiva, string> = {
  lag: "#4A7841", // brand-green
  medium: "#F4DB49", // org-yellow
  hog: "#CF0035", // brand-red
  kritisk: "#7E2D44", // brand-burgundy
};

export const RISK_NIVA_BG: Record<RiskNiva, string> = {
  lag: "bg-green-100 text-green-800 border-green-200",
  medium: "bg-yellow-100 text-yellow-800 border-yellow-200",
  hog: "bg-red-100 text-red-800 border-red-200",
  kritisk: "bg-red-200 text-red-900 border-red-300",
};

export const PLAN_STATUS_LABEL: Record<InternkontrollplanStatus, string> = {
  utkast: "Utkast",
  beslutad: "Beslutad",
  aktiv: "Aktiv",
  avslutad: "Avslutad",
};

export const RISK_STATUS_LABEL: Record<RiskStatus, string> = {
  identifierad: "Identifierad",
  varderad: "Värderad",
  plan: "Plan fastställd",
  aktiv: "Aktiv",
  avslutad: "Avslutad",
};

export const FREKVENS_LABEL: Record<KontrollmomentFrekvens, string> = {
  lopande: "Löpande",
  manadsvis: "Månadsvis",
  kvartalsvis: "Kvartalsvis",
  halvar: "Halvår",
  arsvis: "Årsvis",
  engang: "Engångskontroll",
};

/** Kort vägledning som visas i frekvensväljaren. */
export const FREKVENS_BESKRIVNING: Record<KontrollmomentFrekvens, string> = {
  lopande: "Pågår kontinuerligt – stäms av varje månad",
  manadsvis: "Genomförs en gång per månad (12 tillfällen/år)",
  kvartalsvis: "Genomförs varje kvartal (4 tillfällen/år)",
  halvar: "Genomförs två gånger per år",
  arsvis: "Genomförs en gång per år, återkommer varje år",
  engang: "Görs en enda gång, t.ex. ta fram en policy – momentet avslutas när det är klart",
};


export const KM_STATUS_LABEL: Record<KontrollmomentStatus, string> = {
  aktiv: "Aktiv",
  pausad: "Pausad",
  avslutad: "Avslutad",
};

export const ATGARD_STATUS_LABEL: Record<RiskAtgardStatus, string> = {
  planerad: "Planerad",
  pagaende: "Pågående",
  klar: "Klar",
  avbruten: "Avbruten",
};

export type AtgardUrsprung = "riskatgard" | "avvikelse";

export const ATGARD_URSPRUNG_LABEL: Record<AtgardUrsprung, string> = {
  riskatgard: "Riskåtgärd",
  avvikelse: "Avvikelse",
};

export type AtgardPrioritet = 1 | 2 | 3;

export const ATGARD_PRIORITET_LABEL: Record<AtgardPrioritet, string> = {
  1: "Hög",
  2: "Normal",
  3: "Låg",
};

export const ATGARD_PRIORITET_STIL: Record<AtgardPrioritet, string> = {
  1: "border-red-200 bg-red-50 text-red-700",
  2: "border-border bg-muted text-muted-foreground",
  3: "border-sky-200 bg-sky-50 text-sky-700",
};


export type Internkontrollplan = {
  id: string;
  enhet_id: string;
  ar: number;
  titel: string;
  beskrivning: string | null;
  status: InternkontrollplanStatus;
  beslutad_at: string | null;
  beslutad_av: string | null;
  beslutskommentar: string | null;
  skapad_av: string | null;
  created_at: string;
  updated_at: string;
};

export * from "./ikp-beredning";
import type { IkpStatus } from "./ikp-beredning";

export type Risk = {
  id: string;
  plan_id: string;
  riskomrade: string | null;
  delomrade: string | null;
  titel: string;
  beskrivning: string | null;
  orsak: string | null;
  konsekvens_beskrivning: string | null;
  sannolikhet: number | null;
  konsekvens: number | null;
  agare: string | null;
  mal_id: string | null;
  fran_risk_id?: string | null;
  hantering_enhet?: string | null;
  process_id: string | null;
  till_ikp: boolean;
  ikp_motivering: string | null;
  ikp_status: IkpStatus;
  ikp_kommentar: string | null;
  ikp_ledning_datum: string | null;
  ikp_beslutad_av: string | null;
  ikp_beslutad_at: string | null;
  ikp_beslutskalla: "internkontrollansvarig" | "ledningsgruppen" | null;
  ikp_beslutsdatum: string | null;
  ikp_foreslagen_av: string | null;
  ikp_foreslagen_at: string | null;
  bedomning_motivering?: string | null;
  ai_sannolikhet?: number | null;
  ai_konsekvens?: number | null;
  ai_bedomning_motivering?: string | null;
  status: RiskStatus;
  skapad_av: string | null;
  created_at: string;
  updated_at: string;
};

export type Kontrollmoment = {
  id: string;
  risk_id: string;
  namn: string;
  beskrivning: string | null;
  ansvarig: string | null;
  frekvens: KontrollmomentFrekvens;
  nasta_deadline: string | null;
  status: KontrollmomentStatus;
  metod?: string | null;
  urvalsbeskrivning?: string | null;
  kalla?: string | null;
  kommentarsmall?: string | null;
  created_at: string;
  updated_at: string;
};

export type Kontrollutforande = {
  id: string;
  kontrollmoment_id: string;
  utford_datum: string;
  utford_av: string | null;
  utford_av_namn?: string | null;
  kommentar: string | null;
  avvikelse: boolean;
  avvikelsebeskrivning: string | null;
  bedomning?: string | null;
  urval?: string | null;
  period?: string | null;
  klar?: boolean | null;
  created_at: string;
};

export type RiskAtgard = {
  id: string;
  risk_id: string;
  namn: string;
  beskrivning: string | null;
  ansvarig: string | null;
  deadline: string | null;
  status: RiskAtgardStatus;
  klar_at: string | null;
  klar_kommentar: string | null;
  kontrollmoment_id: string | null;
  utforande_id: string | null;
  ursprung: AtgardUrsprung;
  prioritet: AtgardPrioritet;
  created_at: string;
  updated_at: string;
};


/* ── Beräkningar ────────────────────────────────────────────────────────── */

export function riskvarde(s: number | null, k: number | null): number | null {
  if (!s || !k) return null;
  return s * k;
}

/**
 * Bedömningsskala enligt Organisationen:s dokument "Intern kontroll i Organisationen-koncernen"
 * (Administration → Dokument → Policy för internkontroll). Ändra inte utan nytt beslut.
 */
export const SANNOLIKHET_SKALA: Record<number, { namn: string; beskrivning: string }> = {
  1: { namn: "Osannolik", beskrivning: "Risken för att fel uppstår är mycket liten, näst intill obefintlig. Kan exempelvis handla om att mycket effektiva förebyggande aktiviteter och åtgärder finns på plats." },
  2: { namn: "Mindre sannolik", beskrivning: "Risken att fel uppstår är liten (mer sällan än en gång per år). Kan exempelvis handla om att effektiva förebyggande aktiviteter och åtgärder finns på plats." },
  3: { namn: "Möjlig", beskrivning: "Det finns risk att fel uppstår (någon till några gånger per år). Kan exempelvis handla om att måttligt effektiva förebyggande aktiviteter och åtgärder finns på plats." },
  4: { namn: "Sannolik", beskrivning: "Det finns en hög risk att fel uppstår (sex gånger per år eller oftare). Kan exempelvis handla om att det inte finns några förebyggande aktiviteter och åtgärder på plats." },
};
export const KONSEKVENS_SKALA: Record<number, { namn: string; beskrivning: string }> = {
  1: { namn: "Försumbar/Låg", beskrivning: "Obetydlig eller mycket liten påverkan." },
  2: { namn: "Lindrig/kännbar", beskrivning: "Liten påverkan." },
  3: { namn: "Allvarlig", beskrivning: "Betydande/allvarlig påverkan, uppfattas som besvärande av berörda." },
  4: { namn: "Mycket allvarlig", beskrivning: "Mycket stor påverkan, så stor påverkan att fel ej får uppstå." },
};
/** Till internkontrollplanen väljs risker med riskvärde över denna gräns (> 8). */
export const PLANGRANS_RISKVARDE = 8;
export function kvalificerarForPlan(s: number | null, k: number | null): boolean {
  const v = riskvarde(s, k);
  return v != null && v > PLANGRANS_RISKVARDE;
}

export function rikstniva(s: number | null, k: number | null): RiskNiva | null {
  const v = riskvarde(s, k);
  if (v == null) return null;
  if (v >= 12) return "kritisk";
  if (v > PLANGRANS_RISKVARDE) return "hog";
  if (v >= 4) return "medium";
  return "lag";
}

/* ── Fetch: planer ──────────────────────────────────────────────────────── */

export async function fetchPlaner(ar?: number): Promise<Internkontrollplan[]> {
  let q = supabase.from("internkontrollplan").select("*").order("ar", { ascending: false });
  if (ar) q = q.eq("ar", ar);
  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []) as Internkontrollplan[];
}

export async function fetchPlan(id: string): Promise<Internkontrollplan | null> {
  const { data, error } = await supabase
    .from("internkontrollplan")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data as Internkontrollplan | null;
}

export async function skapaEllerHamtaPlan(
  enhet_id: string,
  ar: number,
): Promise<Internkontrollplan> {
  const { data: existing } = await supabase
    .from("internkontrollplan")
    .select("*")
    .eq("enhet_id", enhet_id)
    .eq("ar", ar)
    .maybeSingle();
  if (existing) return existing as Internkontrollplan;

  const { data: userData } = await supabase.auth.getUser();
  const { data, error } = await supabase
    .from("internkontrollplan")
    .insert({
      enhet_id,
      ar,
      titel: `Internkontrollplan ${ar}`,
      skapad_av: userData.user?.id ?? null,
    })
    .select("*")
    .single();
  if (error) throw error;
  return data as Internkontrollplan;
}

/* ── Fetch: risker ──────────────────────────────────────────────────────── */

export async function fetchRisker(plan_id?: string): Promise<Risk[]> {
  let q = supabase.from("risk").select("*").order("created_at", { ascending: false });
  if (plan_id) q = q.eq("plan_id", plan_id);
  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []) as Risk[];
}

export async function fetchRisk(id: string): Promise<Risk | null> {
  const { data, error } = await supabase.from("risk").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return data as Risk | null;
}

/* ── Fetch: kontrollmoment ──────────────────────────────────────────────── */

export async function fetchKontrollmoment(risk_id?: string): Promise<Kontrollmoment[]> {
  let q = supabase.from("kontrollmoment").select("*").order("created_at", { ascending: true });
  if (risk_id) q = q.eq("risk_id", risk_id);
  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []) as Kontrollmoment[];
}

export async function fetchKontrollmomentForPlan(plan_id: string): Promise<Kontrollmoment[]> {
  const risker = await fetchRisker(plan_id);
  if (risker.length === 0) return [];
  const { data, error } = await supabase
    .from("kontrollmoment")
    .select("*")
    .in(
      "risk_id",
      risker.map((r) => r.id),
    );
  if (error) throw error;
  return (data ?? []) as Kontrollmoment[];
}

/* ── Fetch: utföranden ──────────────────────────────────────────────────── */

export async function fetchUtforanden(kontrollmoment_id: string): Promise<Kontrollutforande[]> {
  const { data, error } = await supabase
    .from("kontrollutforande")
    .select("*")
    .eq("kontrollmoment_id", kontrollmoment_id)
    .order("utford_datum", { ascending: false });
  if (error) throw error;
  return (data ?? []) as Kontrollutforande[];
}

/* ── Fetch: åtgärder ────────────────────────────────────────────────────── */

export async function fetchAtgarder(risk_id?: string): Promise<RiskAtgard[]> {
  let q = supabase
    .from("risk_atgard")
    .select("*")
    .order("deadline", { ascending: true, nullsFirst: false });
  if (risk_id) q = q.eq("risk_id", risk_id);
  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []) as RiskAtgard[];
}

export async function fetchAtgarderForPlan(plan_id: string): Promise<RiskAtgard[]> {
  const risker = await fetchRisker(plan_id);
  if (risker.length === 0) return [];
  const { data, error } = await supabase
    .from("risk_atgard")
    .select("*")
    .in(
      "risk_id",
      risker.map((r) => r.id),
    );
  if (error) throw error;
  return (data ?? []) as RiskAtgard[];
}

/* ── Årscykel-steg (från processkartan) ─────────────────────────────────── */

export type ArscykelSteg = {
  nr: number;
  titel: string;
  period: string; // t.ex. "Jan", "Feb-Mar"
  manader: number[]; // 1-12
  ansvar: string;
  resultat: string;
};

export const ARSCYKEL: ArscykelSteg[] = [
  {
    nr: 1,
    titel: "Förberedelser",
    period: "Jan",
    manader: [1],
    ansvar: "Verksamhetsstrateg",
    resultat: "Förberedelser klara",
  },
  {
    nr: 2,
    titel: "Riskidentifiering",
    period: "Feb",
    manader: [2],
    ansvar: "Ansvarig chef",
    resultat: "Risker registrerade",
  },
  {
    nr: 3,
    titel: "Riskvärdering & prioritering",
    period: "Feb-Mar",
    manader: [2, 3],
    ansvar: "Ansvarig chef",
    resultat: "Prioriterade risker",
  },
  {
    nr: 4,
    titel: "Bestäm kontrollmoment",
    period: "Mar",
    manader: [3],
    ansvar: "Ansvarig chef",
    resultat: "Kontrollmoment fastställda",
  },
  {
    nr: 5,
    titel: "Internkontrollplan beslutas",
    period: "Mar-Apr",
    manader: [3, 4],
    ansvar: "Styrelse",
    resultat: "Planen antagen",
  },
  {
    nr: 6,
    titel: "Genomför kontroller",
    period: "Apr-Dec",
    manader: [4, 5, 6, 7, 8, 9, 10, 11, 12],
    ansvar: "Ansvarig chef",
    resultat: "Kontroller utförda",
  },
  {
    nr: 7,
    titel: "Hantera avvikelser",
    period: "Löpande",
    manader: [4, 5, 6, 7, 8, 9, 10, 11, 12],
    ansvar: "Ansvarig chef",
    resultat: "Avvikelser åtgärdade",
  },
  {
    nr: 8,
    titel: "Halvårsrapport",
    period: "Aug-Sep",
    manader: [8, 9],
    ansvar: "Ansvarig chef",
    resultat: "Insikt & analys klar",
  },
  {
    nr: 9,
    titel: "Helårsrapport",
    period: "Dec-Feb",
    manader: [12, 1, 2],
    ansvar: "Ansvarig chef",
    resultat: "Rapport inlämnad",
  },
  {
    nr: 10,
    titel: "Utvärdering",
    period: "Jan-Feb",
    manader: [1, 2],
    ansvar: "Verksamhetsstrateg",
    resultat: "Slutsatser",
  },
];

export function aktuelltSteg(nu: Date = new Date()): ArscykelSteg {
  const m = nu.getMonth() + 1;
  // Prioritera steg som inte är "Löpande"-långa
  const kandidater = ARSCYKEL.filter((s) => s.manader.includes(m));
  const specifika = kandidater.filter((s) => s.manader.length <= 3);
  return specifika[0] ?? kandidater[0] ?? ARSCYKEL[0];
}

/* ── Genomförande av kontrollmoment ─────────────────────────────────────── */

export async function fetchUtforandenForKm(ids: string[]): Promise<Kontrollutforande[]> {
  if (ids.length === 0) return [];
  const { data, error } = await supabase
    .from("kontrollutforande")
    .select("*")
    .in("kontrollmoment_id", ids)
    .order("utford_datum", { ascending: false });
  if (error) throw error;
  return (data ?? []) as Kontrollutforande[];
}

/** Antal månader mellan två utföranden för en given frekvens (null = ej periodisk). */
export const FREKVENS_MANADER: Record<KontrollmomentFrekvens, number | null> = {
  lopande: 1,
  manadsvis: 1,
  kvartalsvis: 3,
  halvar: 6,
  arsvis: 12,
  engang: null,
};

export function nastaDeadlineEfter(
  frekvens: KontrollmomentFrekvens,
  fran: string,
): string | null {
  const m = FREKVENS_MANADER[frekvens];
  if (m == null) return null;
  const d = new Date(fran + "T00:00:00");
  d.setMonth(d.getMonth() + m);
  return d.toISOString().slice(0, 10);
}

export type KmGenomforandeStatus =
  | "forfallen"
  | "snart"
  | "planerad"
  | "klar"
  | "ej_planerad"
  | "vilande";

export const KM_GENOMFORANDE_LABEL: Record<KmGenomforandeStatus, string> = {
  forfallen: "Försenad",
  snart: "Snart dags",
  planerad: "Att genomföra",
  klar: "Klar",
  ej_planerad: "Ingen deadline",
  vilande: "Vilande",
};

/** Startdatum (ISO) för den period som pågår just nu, givet frekvensen. */
export function aktuellPeriodStart(frekvens: KontrollmomentFrekvens, idag = new Date()): string {
  const ar = idag.getFullYear();
  const man = idag.getMonth() + 1; // 1-12
  const iso = (m: number) => `${ar}-${String(m).padStart(2, "0")}-01`;
  switch (frekvens) {
    case "lopande":
    case "manadsvis":
      return iso(man);
    case "kvartalsvis":
      return iso((Math.ceil(man / 3) - 1) * 3 + 1);
    case "halvar":
      return iso(man <= 6 ? 1 : 7);
    default:
      return iso(1);
  }
}

/**
 * Klar = det finns ett registrerat utförande i den period som pågår nu
 * (engångskontroll: någonsin). Deadline styr bara hur brådskande det är.
 */
export function kmGenomforandeStatus(
  km: Kontrollmoment,
  senasteUtforande: string | null,
): KmGenomforandeStatus {
  if (km.status !== "aktiv") return "vilande";
  if (senasteUtforande) {
    if (km.frekvens === "engang") return "klar";
    if (senasteUtforande >= aktuellPeriodStart(km.frekvens)) return "klar";
  }
  if (!km.nasta_deadline) return "ej_planerad";
  const idag = new Date().toISOString().slice(0, 10);
  if (km.nasta_deadline < idag) return "forfallen";
  const om30 = new Date();
  om30.setDate(om30.getDate() + 30);
  if (km.nasta_deadline <= om30.toISOString().slice(0, 10)) return "snart";
  return "planerad";
}


/** Loggar ett utförande och flyttar fram nästa deadline enligt frekvens. */
export async function loggaUtforande(input: {
  km: Kontrollmoment;
  utford_datum: string;
  kommentar: string | null;
  avvikelse: boolean;
  avvikelsebeskrivning: string | null;
}): Promise<void> {
  const { data: userData } = await supabase.auth.getUser();
  const { error } = await supabase.from("kontrollutforande").insert({
    kontrollmoment_id: input.km.id,
    utford_datum: input.utford_datum,
    utford_av: userData.user?.id ?? null,
    kommentar: input.kommentar,
    avvikelse: input.avvikelse,
    avvikelsebeskrivning: input.avvikelse ? input.avvikelsebeskrivning : null,
  });
  if (error) throw error;

  const nasta = nastaDeadlineEfter(input.km.frekvens, input.utford_datum);
  if (nasta) {
    await supabase
      .from("kontrollmoment")
      .update({ nasta_deadline: nasta })
      .eq("id", input.km.id);
  } else if (input.km.frekvens === "engang") {
    await supabase.from("kontrollmoment").update({ status: "avslutad" }).eq("id", input.km.id);
  }
}

/* ── Utökad kontrolldokumentation ───────────────────────────────────────── */

export type Bedomning = "godkand" | "mindre_anmarkning" | "avvikelse" | "ej_utford";

export const BEDOMNING_LABEL: Record<Bedomning, string> = {
  godkand: "Godkänd",
  mindre_anmarkning: "Mindre anmärkning",
  avvikelse: "Avvikelse",
  ej_utford: "Kunde ej utföras",
};

export const BEDOMNING_STIL: Record<Bedomning, string> = {
  godkand: "bg-green-100 text-green-800 border-green-200",
  mindre_anmarkning: "bg-amber-100 text-amber-900 border-amber-200",
  avvikelse: "bg-red-100 text-red-800 border-red-200",
  ej_utford: "bg-muted text-muted-foreground border-border",
};

export const BEDOMNING_PRICK: Record<Bedomning, string> = {
  godkand: "#4A7841",
  mindre_anmarkning: "#F4DB49",
  avvikelse: "#CF0035",
  ej_utford: "#B9B9B9",
};

export const KOMMENTARSMALL_STANDARD = `Iakttagelser:

Slutsats:`;

export type KontrollBilaga = {
  id: string;
  kontrollmoment_id: string;
  utforande_id: string | null;
  filnamn: string;
  storage_path: string;
  storlek: number | null;
  mime_typ: string | null;
  beskrivning: string | null;
  uppladdad_av: string | null;
  uppladdad_av_namn: string | null;
  created_at: string;
};

export async function fetchKontrollmomentEtt(id: string): Promise<Kontrollmoment | null> {
  const { data, error } = await supabase
    .from("kontrollmoment")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data as Kontrollmoment | null;
}

export async function fetchBilagor(kontrollmoment_id: string): Promise<KontrollBilaga[]> {
  const { data, error } = await supabase
    .from("kontrollbilaga")
    .select("*")
    .eq("kontrollmoment_id", kontrollmoment_id)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as KontrollBilaga[];
}

export async function fetchAnteckning(kontrollmoment_id: string): Promise<string> {
  const { data, error } = await supabase
    .from("kontrollanteckning")
    .select("text")
    .eq("kontrollmoment_id", kontrollmoment_id)
    .maybeSingle();
  if (error) throw error;
  return data?.text ?? "";
}

export async function sparaAnteckning(kontrollmoment_id: string, text: string): Promise<void> {
  const { data: userData } = await supabase.auth.getUser();
  const uid = userData.user?.id;
  if (!uid) throw new Error("Inte inloggad");
  const { error } = await supabase
    .from("kontrollanteckning")
    .upsert(
      { kontrollmoment_id, user_id: uid, text, updated_at: new Date().toISOString() },
      { onConflict: "kontrollmoment_id,user_id" },
    );
  if (error) throw error;
}

/** Utökat utförande – sparar bedömning, urval och period, samt flyttar fram deadline. */
export async function sparaUtforande(input: {
  km: Kontrollmoment;
  utforande_id?: string | null;
  utford_datum: string;
  period: string | null;
  bedomning: Bedomning;
  urval: string | null;
  kommentar: string | null;
  avvikelsebeskrivning: string | null;
  klar: boolean;
  utford_av_namn: string | null;
}): Promise<string> {
  const { data: userData } = await supabase.auth.getUser();
  const avvikelse = input.bedomning === "avvikelse";
  const rad = {
    kontrollmoment_id: input.km.id,
    utford_datum: input.utford_datum,
    period: input.period,
    bedomning: input.bedomning,
    urval: input.urval,
    kommentar: input.kommentar,
    avvikelse,
    avvikelsebeskrivning: avvikelse ? input.avvikelsebeskrivning : null,
    klar: input.klar,
    utford_av: userData.user?.id ?? null,
    utford_av_namn: input.utford_av_namn,
  };

  let id = input.utforande_id ?? null;
  if (id) {
    const { error } = await supabase.from("kontrollutforande").update(rad).eq("id", id);
    if (error) throw error;
  } else {
    const { data, error } = await supabase
      .from("kontrollutforande")
      .insert(rad)
      .select("id")
      .single();
    if (error) throw error;
    id = data.id as string;
  }

  if (input.klar) {
    const nasta = nastaDeadlineEfter(input.km.frekvens, input.utford_datum);
    if (nasta) {
      await supabase.from("kontrollmoment").update({ nasta_deadline: nasta }).eq("id", input.km.id);
    } else if (input.km.frekvens === "engang") {
      await supabase.from("kontrollmoment").update({ status: "avslutad" }).eq("id", input.km.id);
    }
  }
  return id!;
}

/* ── Perioder (delas av kontrollkort, enhetsvy och koncernvy) ───────────── */

export const MANADER = [
  "Jan", "Feb", "Mar", "Apr", "Maj", "Jun",
  "Jul", "Aug", "Sep", "Okt", "Nov", "Dec",
];

export type IkPeriod = { nyckel: string; etikett: string };

export function perioderFor(frekvens: KontrollmomentFrekvens, ar: number): IkPeriod[] {
  switch (frekvens) {
    case "manadsvis":
    case "lopande":
      return MANADER.map((m, i) => ({
        nyckel: `${ar}-${String(i + 1).padStart(2, "0")}`,
        etikett: `${m} ${ar}`,
      }));
    case "kvartalsvis":
      return [1, 2, 3, 4].map((q) => ({ nyckel: `${ar}-Q${q}`, etikett: `Q${q} ${ar}` }));
    case "halvar":
      return [1, 2].map((h) => ({ nyckel: `${ar}-H${h}`, etikett: `H${h} ${ar}` }));
    default:
      return [{ nyckel: `${ar}`, etikett: `${ar}` }];
  }
}

/** Vilket kvartal (1-4) hör ett utförande till? */
export function kvartalFor(u: Kontrollutforande): number {
  const p = u.period ?? "";
  const q = /-Q([1-4])$/.exec(p);
  if (q) return Number(q[1]);
  const h = /-H([12])$/.exec(p);
  if (h) return h[1] === "1" ? 1 : 3;
  const m = /-(\d{2})$/.exec(p);
  const man = m ? Number(m[1]) : Number(u.utford_datum.slice(5, 7));
  return Math.min(4, Math.max(1, Math.ceil(man / 3)));
}

export function arFor(u: Kontrollutforande): number {
  return Number((u.period ?? u.utford_datum).slice(0, 4));
}

/* ── Åtgärd från avvikelse ──────────────────────────────────────────────── */

export async function skapaAtgard(input: {
  risk_id: string;
  namn: string;
  beskrivning: string | null;
  ansvarig: string | null;
  deadline: string | null;
  kontrollmoment_id?: string | null;
  utforande_id?: string | null;
  ursprung?: AtgardUrsprung;
  prioritet?: AtgardPrioritet;
  status?: RiskAtgardStatus;
}): Promise<RiskAtgard> {
  const { data: userData } = await supabase.auth.getUser();
  const { data, error } = await supabase
    .from("risk_atgard")
    .insert({
      risk_id: input.risk_id,
      namn: input.namn,
      beskrivning: input.beskrivning,
      ansvarig: input.ansvarig,
      deadline: input.deadline,
      kontrollmoment_id: input.kontrollmoment_id ?? null,
      utforande_id: input.utforande_id ?? null,
      ursprung: input.ursprung ?? "riskatgard",
      prioritet: input.prioritet ?? 2,
      status: input.status ?? "planerad",
      skapad_av: userData.user?.id ?? null,
    })
    .select("*")
    .single();
  if (error) throw error;
  return data as RiskAtgard;
}


/* ── Aggregat för enhets- och koncernvy ─────────────────────────────────── */

export type IkAggregatRad = {
  plan: Internkontrollplan;
  risk: Risk;
  km: Kontrollmoment;
  utforanden: Kontrollutforande[];
  atgarder: RiskAtgard[];
};

export type IkAggregat = {
  ar: number;
  rader: IkAggregatRad[];
  planer: Internkontrollplan[];
  risker: Risk[];
  atgarder: RiskAtgard[];
};

/** Hämtar hela internkontrollbilden för ett år (valfritt begränsat till enheter). */
export async function fetchIkAggregat(ar: number, enhetIds?: Set<string>): Promise<IkAggregat> {
  const alla = await fetchPlaner(ar);
  const planer = enhetIds ? alla.filter((p) => enhetIds.has(p.enhet_id)) : alla;
  if (planer.length === 0) return { ar, rader: [], planer: [], risker: [], atgarder: [] };

  const planIds = planer.map((p) => p.id);
  const { data: riskData, error: rErr } = await supabase
    .from("risk")
    .select("*")
    .in("plan_id", planIds);
  if (rErr) throw rErr;
  const risker = (riskData ?? []) as Risk[];
  if (risker.length === 0) return { ar, rader: [], planer, risker: [], atgarder: [] };

  const riskIds = risker.map((r) => r.id);
  const [{ data: kmData, error: kErr }, { data: atgData, error: aErr }] = await Promise.all([
    supabase.from("kontrollmoment").select("*").in("risk_id", riskIds),
    supabase.from("risk_atgard").select("*").in("risk_id", riskIds),
  ]);
  if (kErr) throw kErr;
  if (aErr) throw aErr;
  const km = (kmData ?? []) as Kontrollmoment[];
  const atgarder = (atgData ?? []) as RiskAtgard[];

  const utforanden = await fetchUtforandenForKm(km.map((k) => k.id));

  const planById = new Map(planer.map((p) => [p.id, p]));
  const riskById = new Map(risker.map((r) => [r.id, r]));
  const utfByKm = new Map<string, Kontrollutforande[]>();
  for (const u of utforanden) {
    const arr = utfByKm.get(u.kontrollmoment_id) ?? [];
    arr.push(u);
    utfByKm.set(u.kontrollmoment_id, arr);
  }
  const atgByRisk = new Map<string, RiskAtgard[]>();
  for (const a of atgarder) {
    const arr = atgByRisk.get(a.risk_id) ?? [];
    arr.push(a);
    atgByRisk.set(a.risk_id, arr);
  }

  const rader: IkAggregatRad[] = [];
  for (const k of km) {
    const risk = riskById.get(k.risk_id);
    if (!risk) continue;
    const plan = planById.get(risk.plan_id);
    if (!plan) continue;
    rader.push({
      plan,
      risk,
      km: k,
      utforanden: (utfByKm.get(k.id) ?? []).filter((u) => arFor(u) === ar),
      atgarder: atgByRisk.get(risk.id) ?? [],
    });
  }
  return { ar, rader, planer, risker, atgarder };
}

/** Sammanfattande läge för ett kontrollmoment i en given period. */
export type PeriodLage = "klar" | "avvikelse" | "utkast" | "saknas";

export function periodLage(utforanden: Kontrollutforande[], kvartal: number): PeriodLage {
  const iQ = utforanden.filter((u) => kvartalFor(u) === kvartal);
  if (iQ.length === 0) return "saknas";
  if (iQ.some((u) => u.avvikelse || u.bedomning === "avvikelse")) return "avvikelse";
  if (iQ.some((u) => u.klar !== false)) return "klar";
  return "utkast";
}

export const PERIOD_LAGE_FARG: Record<PeriodLage, string> = {
  klar: "#4A7841",
  avvikelse: "#CF0035",
  utkast: "#F4DB49",
  saknas: "#DFDFDF",
};

export const PERIOD_LAGE_LABEL: Record<PeriodLage, string> = {
  klar: "Genomförd",
  avvikelse: "Avvikelse",
  utkast: "Påbörjad",
  saknas: "Ej genomförd",
};

/** Vilka kvartal är relevanta för en frekvens? */
export function kvartalForFrekvens(frekvens: KontrollmomentFrekvens): number[] {
  switch (frekvens) {
    case "manadsvis":
    case "lopande":
    case "kvartalsvis":
      return [1, 2, 3, 4];
    case "halvar":
      return [2, 4];
    default:
      return [4];
  }
}

/* ── Planer där jag har ett personligt uppdrag (utanför min enhet) ───────── */

export async function fetchMinaUppdragPlanIds(userId: string): Promise<string[]> {
  const [km, risk, atg] = await Promise.all([
    supabase.from("kontrollmoment").select("risk_id").eq("ansvarig", userId),
    supabase.from("risk").select("id, plan_id").eq("agare", userId),
    supabase.from("risk_atgard").select("risk_id").eq("ansvarig", userId),
  ]);
  const riskIds = new Set<string>([
    ...((km.data ?? []).map((r) => r.risk_id as string)),
    ...((atg.data ?? []).map((r) => r.risk_id as string)),
  ]);
  const planIds = new Set<string>((risk.data ?? []).map((r) => r.plan_id as string));
  if (riskIds.size > 0) {
    const { data } = await supabase
      .from("risk")
      .select("plan_id")
      .in("id", Array.from(riskIds));
    for (const r of data ?? []) planIds.add(r.plan_id as string);
  }
  return Array.from(planIds);
}

/** Internkontrollansvarig flyttar ett förslag vidare (databasen kontrollerar rollen). */
export async function hanteraIkpForslag(args: {
  riskId: string;
  status: Exclude<IkpStatus, "ej_foreslagen">;
  kommentar?: string | null;
  ledningDatum?: string | null;
  beslutskalla?: "internkontrollansvarig" | "ledningsgruppen" | null;
  beslutsdatum?: string | null;
}) {
  const { error } = await supabase.rpc("ikp_registrera_hantering", {
    _risk_id: args.riskId,
    _status: args.status,
    _kommentar: args.kommentar ?? "",
    _ledning_datum: (args.ledningDatum || null) as string,
    _beslutskalla: (args.beslutskalla || null) as string,
    _beslutsdatum: (args.beslutsdatum || null) as string,
  });
  if (error) throw error;
}
