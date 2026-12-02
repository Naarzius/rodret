import { supabase } from "@/integrations/supabase/client";
import {
  fetchAffarsplansmal,
  fetchMalomraden,
  type Affarsplansmal,
  type Malomrade,
} from "@/lib/data";

/* ── Typer ──────────────────────────────────────────────────────────────── */

export type PlaneringssessionStatus = "forbereds" | "pagaende" | "avslutad" | "overford";
export type ForslagBeslut = "oprovat" | "beslutad" | "parkerad" | "forkastad";

export const SESSION_STATUS_LABEL: Record<PlaneringssessionStatus, string> = {
  forbereds: "Förbereds",
  pagaende: "Pågår",
  avslutad: "Avslutad",
  overford: "Överförd",
};

export const BESLUT_LABEL: Record<ForslagBeslut, string> = {
  oprovat: "Inte beslutat",
  beslutad: "Beslutad",
  parkerad: "Parkerad",
  forkastad: "Förkastad",
};

export type SessionLage = "facilitator" | "gemensamt";

export const LAGE_LABEL: Record<SessionLage, string> = {
  facilitator: "Facilitatorläge",
  gemensamt: "Gemensamt läge",
};

export const LAGE_BESKRIVNING: Record<SessionLage, string> = {
  facilitator:
    "En person skriver och skärmen projiceras. Passar när alla inte har konto i Rodret.",
  gemensamt:
    "Alla loggar in på sin egen telefon eller dator och skriver själva. Kräver att teamet har konton.",
};

export type Gissningar = {
  gronaMal?: number | null;
  klaraAktiviteter?: number | null;
  samstMal?: string | null;
  visat?: boolean;
};

export type Planeringssession = {
  id: string;
  delomrade_id?: string | null;
  enhet_id: string;
  ar: number;
  titel: string;
  datum: string | null;
  status: PlaneringssessionStatus;
  anonyma_forslag: boolean;
  max_antal_mal: number;
  deltagare: string | null;
  skapad_av: string | null;
  overford_at: string | null;
  overford_av: string | null;
  created_at: string;
  updated_at: string;
  lage: SessionLage;
  gissningar: Gissningar;
  max_affarsmal: number;
  slutar_vi_gora: string | null;
  rostning_synlig: boolean;
  onskat_lage: string | null;
  nulage_text: string | null;
  /** Frågor som är öppna för insamling just nu, t.ex. "nulage:fungerar". */
  oppna_fragor: string[];
  /** Förvaltningsområde i Enkätkällan som hyresgästenkäten hämtas för. */
  hyresgast_omrade: string | null;
  /** Punkter ur hyresgästenkäten som gruppen valt att ta med. */
  hyresgast_fokus: HyresgastFokus[];
  /** Fokusområden som sammanfattar hela dagen, inför målformuleringen. */
  fokusomraden: Fokusomrade[];
  /** Senast hämtade analys av hyresgästenkäten, så att alla punkter finns kvar. */
  hyresgast_analys: HyresgastAnalysSparad | null;
};

export type HyresgastFokus = { titel: string; varfor: string; paverkan?: "direkt" | "tillsammans" | null };
export type HyresgastAnalysSparad = {
  sammanfattning: string;
  period: string | null;
  fokus: HyresgastFokus[];
  nyckeltal?: { fraga: string; varde: string; forandring: string | null; kommentar: string }[];
  planMal?: { mal: string; insatser: string[] }[];
  valdaNyckeltal?: string[];
  valdaPlan?: string[];
  enhetsKopplingar?: { titel: string; koppling: string; belagg: string }[];
  enhetNamn?: string;
  enhetId?: string;
};
export type FokusKalla = "nulage" | "onskat" | "forflyttning" | "affarsmal" | "hyresgaster";
export type FokusKategori = "forflyttning" | "paverkan" | "hyresgaster";
export type Fokusomrade = { titel: string; beskrivning: string; kallor: FokusKalla[]; kategori?: FokusKategori };
export const FOKUS_KATEGORIER: { key: FokusKategori; titel: string; undertitel: string }[] = [
  { key: "forflyttning", titel: "Från nuläge till önskat läge", undertitel: "Utifrån förflyttningen ni gjort" },
  { key: "paverkan", titel: "Vad kan vi påverka?", undertitel: "Utifrån affärsmålen ni valt" },
  { key: "hyresgaster", titel: "Vad säger hyresgästerna?", undertitel: "Utifrån hyresgästenkäten" },
];
/** Äldre fokusområden saknar kategori, härled den från källorna. */
export function fokusKategori(f: Fokusomrade): FokusKategori {
  if (f.kategori) return f.kategori;
  if (f.kallor[0] === "hyresgaster") return "hyresgaster";
  if (f.kallor[0] === "affarsmal") return "paverkan";
  return "forflyttning";
}
export const FOKUS_KALLA_LABEL: Record<FokusKalla, string> = {
  nulage: "Nuläget",
  onskat: "Önskat läge",
  forflyttning: "Förflyttningen",
  affarsmal: "Affärsmålen",
  hyresgaster: "Hyresgästerna",
};

/** Enhetens namn i Rodret → förvaltningsområdets namn i Enkätkällan. */
export const SURVEY_OMRADEN = [
  "Exempelområde A", "Exempelområde B", "Exempelområde C", "Exempelområde D", "Exempelområde E", "Exempelområde F",
] as const;
export function surveyOmradeForEnhet(namn: string): string | null {
  const n = namn.toLowerCase();
  if (n.includes("exempelområde a")) return "Exempelområde A";
  if (n === "centrum") return "Exempelområde B";
  if (n.includes("exempelområde c")) return "Exempelområde C";
  if (n.includes("exempelområde d")) return "Exempelområde D";
  if (n.includes("exempelområde e") || n.includes("exempelområde e")) return "Exempelområde E";
  if (n.includes("exempelområde f")) return "Exempelområde F";
  return null;
}

/** Hela organisationen: alla förvaltningsområden sammanvägda, för kundnära enheter utan eget område. */
export const HELA_ORG = "Hela organisationen";

/** Kundnära enheter möter hyresgäster i hela Organisationen; övriga är interna (HR, ekonomi m.fl.). */
export function arKundnaraEnhet(namn: string): boolean {
  return /kund|boende|felanm|uthyr|hyres|marknad|förvalt|forvalt/i.test(namn);
}

export function standardOmradeForEnhet(namn: string): string | null {
  return surveyOmradeForEnhet(namn) ?? (arKundnaraEnhet(namn) ? HELA_ORG : null);
}



/* ── Inspel till nuläge och önskat läge ─────────────────────────────────── */

export type InspelTyp = "nulage" | "onskat";

/**
 * Tre öppna frågor i stället för färdiga påståenden. Frågorna ger struktur
 * utan att servera svaren.
 */
export type Fraga = { nyckel: string; fraga: string; hjalp: string; sidofraga?: boolean };

export const FRAGOR: Record<InspelTyp, Fraga[]> = {
  nulage: [
    { nyckel: "fungerar", fraga: "Vad fungerar bra hos oss idag?", hjalp: "Något ni gör som ni vill behålla." },
    {
      nyckel: "skaver",
      fraga: "Vad skaver, och vem märker det?",
      hjalp:
        "Det som återkommer och stör arbetet. Skriv gärna vem som drabbas: en hyresgäst, en kollega på en annan enhet, eller ni själva.",
    },
    { nyckel: "tid", fraga: "Vad tar mest av vår tid?", hjalp: "Där timmarna faktiskt går, oavsett om det är planerat." },
    {
      nyckel: "utanfor",
      fraga: "Något som stör er men som ni inte rår över?",
      hjalp: "Skriv gärna ned det. Det blir inget mål, men det samlas ihop så att ni kan ta det vidare.",
      sidofraga: true,
    },
  ],
  onskat: [
    { nyckel: "annorlunda", fraga: "Vad ska vara annorlunda när året är slut?", hjalp: "Beskriv det som om ni redan är där." },
    { nyckel: "vet_vi", fraga: "Hur vet vi att vi lyckats?", hjalp: "Vad skulle ni se, höra eller mäta som visar att ni är där?" },
    { nyckel: "marks", fraga: "Hur märks det för dem vi finns till för?", hjalp: "En hyresgäst, eller den enhet ni levererar till." },
  ],
};

export const INSPEL_TYP_LABEL: Record<InspelTyp, string> = {
  nulage: "Nuläge",
  onskat: "Önskat läge",
};

export const fragaNyckel = (typ: InspelTyp, nyckel: string) => `${typ}:${nyckel}`;

export type Planeringsinspel = {
  id: string;
  session_id: string;
  typ: InspelTyp;
  text: string;
  pastaende_nyckel: string | null;
  user_id: string | null;
  created_at: string;
};

export async function fetchInspel(sessionId: string): Promise<Planeringsinspel[]> {
  const { data, error } = await supabase
    .from("planeringsinspel")
    .select("*")
    .eq("session_id", sessionId)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return (data ?? []) as Planeringsinspel[];
}

/**
 * Inspel sparas helt anonymt: ingen användare kopplas till raden. För att man
 * ändå ska kunna ta bort sitt eget svar sparas id:t bara lokalt i webbläsaren.
 */
export async function laggInspel(input: {
  session_id: string;
  typ: InspelTyp;
  text: string;
  pastaende_nyckel?: string | null;
}): Promise<string | null> {
  const { data, error } = await supabase
    .from("planeringsinspel")
    .insert({
      session_id: input.session_id,
      typ: input.typ,
      text: input.text,
      pastaende_nyckel: input.pastaende_nyckel ?? null,
      user_id: null,
    })
    .select("id")
    .single();
  if (error) throw error;
  return data?.id ?? null;
}

export async function taBortInspel(id: string): Promise<void> {
  const { error } = await supabase.from("planeringsinspel").delete().eq("id", id);
  if (error) throw error;
}

export async function andraInspel(id: string, text: string): Promise<void> {
  const { error } = await supabase.from("planeringsinspel").update({ text }).eq("id", id);
  if (error) throw error;
}

const EGNA_NYCKEL = (sessionId: string) => `malverkstan-egna-inspel-${sessionId}`;

export function egnaInspelIds(sessionId: string): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(EGNA_NYCKEL(sessionId));
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

export function sparaEgetInspel(sessionId: string, id: string): void {
  if (typeof window === "undefined") return;
  const nu = egnaInspelIds(sessionId);
  window.localStorage.setItem(EGNA_NYCKEL(sessionId), JSON.stringify([...nu, id]));
}

export function glomEgetInspel(sessionId: string, id: string): void {
  if (typeof window === "undefined") return;
  const nu = egnaInspelIds(sessionId).filter((x) => x !== id);
  window.localStorage.setItem(EGNA_NYCKEL(sessionId), JSON.stringify(nu));
}

export type Paverkan = "mycket" | "nagot" | "inte_alls";

export const PAVERKAN_LABEL: Record<Paverkan, string> = {
  mycket: "Vi påverkar direkt",
  nagot: "Vi påverkar indirekt",
  inte_alls: "Vi påverkar inte alls",
};

export const PAVERKAN_HJALP: Record<Paverkan, string> = {
  mycket: "Det vi gör syns i det här målet.",
  nagot: "Vi äger inte målet, men vi påverkar någon eller något som gör det.",
  inte_alls: "Ligger helt utanför vårt uppdrag.",
};

export type Planeringstolkning = {
  id: string;
  session_id: string;
  affarsplansmal_id: string;
  paverkan: Paverkan | null;
  var_paverkar_vi: string | null;
  vad_gor_vi_redan: string | null;
  vad_behover_forandras: string | null;
  varfor_inte: string | null;
  hallbarhet?: string[] | null;
};


export type Planeringsforslag = {
  id: string;
  session_id: string;
  malomrade_id: string | null;
  affarsplansmal_id: string | null;
  titel: string;
  motivering: string | null;
  hur_vet_vi: string | null;
  hallbarhet: string | null;
  hallbarhetsomrade_id: string | null;
  hallbarhetsomrade2_id: string | null;
  hallbarhet2: string | null;
  forslagsstallare_id: string | null;
  forslagsstallare_namn: string | null;
  beslut: ForslagBeslut;
  beslutskommentar: string | null;
  sortering: number;
  overford_mal_id: string | null;
  created_at: string;
  kvalitet_tillstand: boolean;
  kvalitet_matbart: boolean;
  kvalitet_paverkbart: boolean;
  kvalitet_kopplat: boolean;
  kvalitet_hyresgast: boolean;
  roster_manuellt: number | null;
  utkast: import("@/components/mal-registrering").MalUtkast | null;
};

export const KVALITET_FALT = [
  { falt: "kvalitet_tillstand", fraga: "Målet beskriver ett tillstånd vi ska nå, inte en aktivitet vi ska göra" },
  { falt: "kvalitet_matbart", fraga: "Vi kan svara på hur vi vet att vi lyckats" },
  { falt: "kvalitet_paverkbart", fraga: "Målet ligger inom det vi själva kan påverka" },
  { falt: "kvalitet_kopplat", fraga: "Målet bidrar till det valda affärsmålet" },
  {
    falt: "kvalitet_hyresgast",
    fraga:
      "Vi kan svara på vad som blir bättre för hyresgästen, eller för kollegorna om vi är en stödfunktion",
  },
] as const;

export type KvalitetFalt = (typeof KVALITET_FALT)[number]["falt"];

/** Ett förslag har klarat kvalitetskollen när alla fem frågor är bockade. */
export function harKlaratKvalitet(f: Planeringsforslag): boolean {
  return KVALITET_FALT.every((k) => f[k.falt]);
}


export type Planeringsrost = {
  id: string;
  forslag_id: string;
  user_id: string;
};

/* ── Sessioner ──────────────────────────────────────────────────────────── */

export async function fetchSessioner(): Promise<Planeringssession[]> {
  const { data, error } = await supabase
    .from("planeringssession")
    .select("*")
    .order("ar", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as unknown as Planeringssession[];
}

export async function fetchSession(id: string): Promise<Planeringssession | null> {
  const { data, error } = await supabase
    .from("planeringssession")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return (data ?? null) as Planeringssession | null;
}

export async function skapaSession(input: {
  enhet_id: string;
  delomrade_id?: string | null;
  ar: number;
  titel: string;
  datum: string | null;
  max_antal_mal: number;
  max_affarsmal: number;
  lage: SessionLage;
  anonyma_forslag: boolean;
  deltagare: string | null;
  skapad_av: string;
  status?: PlaneringssessionStatus;
}): Promise<Planeringssession> {
  const { status = "forbereds", ...rest } = input;
  const { data, error } = await supabase
    .from("planeringssession")
    .insert({ ...rest, status })
    .select("*")
    .single();
  if (error) throw error;
  return data as unknown as Planeringssession;
}

export async function uppdateraSession(
  id: string,
  patch: Partial<
    Pick<
      Planeringssession,
      | "titel" | "datum" | "status" | "anonyma_forslag" | "max_antal_mal" | "deltagare"
      | "lage" | "gissningar" | "max_affarsmal" | "slutar_vi_gora" | "rostning_synlig"
      | "onskat_lage" | "nulage_text" | "oppna_fragor"
      | "hyresgast_omrade" | "hyresgast_fokus" | "fokusomraden" | "hyresgast_analys"
    >
  >,
): Promise<void> {
  const { error } = await supabase.from("planeringssession").update(patch).eq("id", id);
  if (error) throw error;
}


export async function taBortSession(id: string): Promise<void> {
  const { error } = await supabase.from("planeringssession").delete().eq("id", id);
  if (error) throw error;
}

/* ── Tolkningar ─────────────────────────────────────────────────────────── */

export async function fetchTolkningar(sessionId: string): Promise<Planeringstolkning[]> {
  const { data, error } = await supabase
    .from("planeringstolkning")
    .select("*")
    .eq("session_id", sessionId);
  if (error) throw error;
  return (data ?? []) as Planeringstolkning[];
}

export async function sparaTolkning(
  input: {
    session_id: string;
    affarsplansmal_id: string;
  } & Partial<
    Pick<
      Planeringstolkning,
      "paverkan" | "var_paverkar_vi" | "vad_gor_vi_redan" | "vad_behover_forandras" | "varfor_inte" | "hallbarhet"
    >
  >,
): Promise<void> {
  const { error } = await supabase
    .from("planeringstolkning")
    .upsert(input, { onConflict: "session_id,affarsplansmal_id" });
  if (error) throw error;
}

/* ── Förslag ────────────────────────────────────────────────────────────── */

export async function fetchForslag(sessionId: string): Promise<Planeringsforslag[]> {
  const { data, error } = await supabase
    .from("planeringsforslag")
    .select("*")
    .eq("session_id", sessionId)
    .order("sortering")
    .order("created_at");
  if (error) throw error;
  return (data ?? []) as Planeringsforslag[];
}

export async function skapaForslag(input: {
  session_id: string;
  malomrade_id: string | null;
  affarsplansmal_id: string | null;
  titel: string;
  motivering: string | null;
  hur_vet_vi: string | null;
  hallbarhet?: string | null;
  forslagsstallare_id: string | null;
  forslagsstallare_namn: string | null;
  utkast?: unknown;
}): Promise<void> {
  const { error } = await supabase.from("planeringsforslag").insert(input as never);
  if (error) throw error;
}

export async function uppdateraForslag(
  id: string,
  patch: Partial<
    Pick<
      Planeringsforslag,
      | "titel" | "motivering" | "hur_vet_vi" | "hallbarhet" | "hallbarhetsomrade_id" | "hallbarhetsomrade2_id" | "hallbarhet2" | "affarsplansmal_id" | "malomrade_id" | "beslut"
      | "beslutskommentar" | "sortering" | "roster_manuellt" | "utkast"
      | KvalitetFalt
    >
  >,
): Promise<void> {

  const { error } = await supabase.from("planeringsforslag").update(patch as never).eq("id", id);
  if (error) throw error;
}

export async function taBortForslag(id: string): Promise<void> {
  const { error } = await supabase.from("planeringsforslag").delete().eq("id", id);
  if (error) throw error;
}

/* ── Röster ─────────────────────────────────────────────────────────────── */

export async function fetchRoster(forslagIds: string[]): Promise<Planeringsrost[]> {
  if (forslagIds.length === 0) return [];
  const { data, error } = await supabase
    .from("planeringsrost")
    .select("id, forslag_id, user_id")
    .in("forslag_id", forslagIds);
  if (error) throw error;
  return (data ?? []) as Planeringsrost[];
}

export async function toggleRost(forslagId: string, userId: string, harRostat: boolean): Promise<void> {
  if (harRostat) {
    const { error } = await supabase
      .from("planeringsrost")
      .delete()
      .eq("forslag_id", forslagId)
      .eq("user_id", userId);
    if (error) throw error;
  } else {
    const { error } = await supabase
      .from("planeringsrost")
      .insert({ forslag_id: forslagId, user_id: userId });
    if (error) throw error;
  }
}

/* ── Nuläge (steg 1) ────────────────────────────────────────────────────── */

export type NulageMal = {
  id: string;
  titel: string;
  status: string;
  trafikljus: "gron" | "gul" | "rod" | "ingen";
  bedomning: string | null;
  matt: { namn: string; enhet_text: string | null; utgangsvarde: number | null; malvarde: number | null; senaste: number | null }[];
  oppnaAktiviteter: { id: string; titel: string; status: string; deadline: string | null; ansvarig: string | null }[];
};

export type NulageAtgard = {
  id: string;
  namn: string;
  status: string;
  deadline: string | null;
  risktitel: string | null;
};

export type Nulage = {
  mal: NulageMal[];
  atgarder: NulageAtgard[];
  /** Antal aktiviteter som blev klara under året, används i gissningsmomentet. */
  klaraAktiviteter: number;
};


/** Hämtar fjolårets bild för enheten: mål, trafikljus, mått, öppna aktiviteter och öppna internkontrollåtgärder. */
export async function fetchNulage(enhetId: string, foregaendeAr: number): Promise<Nulage> {
  const { data: malData, error: e1 } = await supabase
    .from("verksamhetsmal")
    .select("id, titel, status")
    .eq("enhet_id", enhetId)
    .eq("ar", foregaendeAr)
    .order("titel");
  if (e1) throw e1;
  const mal = malData ?? [];
  const malIds = mal.map((m) => m.id);

  const [uppf, matt, mattvarden, aktiviteter, atgarder] = await Promise.all([
    malIds.length
      ? supabase
          .from("uppfoljning")
          .select("mal_id, period, status, kommentar, updated_at")
          .in("mal_id", malIds)
          .eq("ar", foregaendeAr)
          .order("updated_at", { ascending: false })
      : Promise.resolve({ data: [], error: null }),
    malIds.length
      ? supabase
          .from("matt")
          .select("id, mal_id, namn, enhet_text, utgangsvarde, malvarde, sortering")
          .in("mal_id", malIds)
          .order("sortering")
      : Promise.resolve({ data: [], error: null }),
    malIds.length
      ? supabase
          .from("mattvarde")
          .select("matt_id, varde, updated_at, matt!inner(mal_id)")
          .in("matt.mal_id", malIds)
          .eq("ar", foregaendeAr)
          .order("updated_at", { ascending: false })
      : Promise.resolve({ data: [], error: null }),
    malIds.length
      ? supabase
          .from("aktivitet")
          .select("id, mal_id, titel, status, deadline, ansvarig")
          .in("mal_id", malIds)
      : Promise.resolve({ data: [], error: null }),

    supabase
      .from("risk_atgard")
      .select("id, namn, status, deadline, risk!inner(titel, plan_id, internkontrollplan!inner(enhet_id))")
      .neq("status", "klar")
      .eq("risk.internkontrollplan.enhet_id", enhetId),
  ]);

  const senasteLjus = new Map<string, { status: string; kommentar: string | null }>();
  for (const u of (uppf.data ?? []) as { mal_id: string; status: string; kommentar: string | null }[]) {
    if (!senasteLjus.has(u.mal_id)) senasteLjus.set(u.mal_id, { status: u.status, kommentar: u.kommentar });
  }
  const senasteVarde = new Map<string, number | null>();
  for (const v of (mattvarden.data ?? []) as { matt_id: string; varde: number | null }[]) {
    if (!senasteVarde.has(v.matt_id)) senasteVarde.set(v.matt_id, v.varde);
  }

  const mattByMal = new Map<string, NulageMal["matt"]>();
  for (const m of (matt.data ?? []) as {
    id: string; mal_id: string; namn: string; enhet_text: string | null; utgangsvarde: number | null; malvarde: number | null;
  }[]) {
    const arr = mattByMal.get(m.mal_id) ?? [];
    arr.push({
      namn: m.namn,
      enhet_text: m.enhet_text,
      utgangsvarde: m.utgangsvarde,
      malvarde: m.malvarde,
      senaste: senasteVarde.get(m.id) ?? null,
    });
    mattByMal.set(m.mal_id, arr);
  }

  const aktByMal = new Map<string, NulageMal["oppnaAktiviteter"]>();
  let klaraAktiviteter = 0;
  for (const a of (aktiviteter.data ?? []) as {
    id: string; mal_id: string; titel: string; status: string; deadline: string | null; ansvarig: string | null;
  }[]) {
    if (a.status === "klar") {
      klaraAktiviteter++;
      continue;
    }
    const arr = aktByMal.get(a.mal_id) ?? [];
    arr.push({ id: a.id, titel: a.titel, status: a.status, deadline: a.deadline, ansvarig: a.ansvarig });
    aktByMal.set(a.mal_id, arr);
  }

  return {
    klaraAktiviteter,

    mal: mal.map((m) => {
      const ljus = senasteLjus.get(m.id);
      return {
        id: m.id,
        titel: m.titel,
        status: m.status,
        trafikljus: (ljus?.status ?? "ingen") as NulageMal["trafikljus"],
        bedomning: ljus?.kommentar ?? null,
        matt: mattByMal.get(m.id) ?? [],
        oppnaAktiviteter: aktByMal.get(m.id) ?? [],
      };
    }),
    atgarder: ((atgarder.data ?? []) as unknown as {
      id: string; namn: string; status: string; deadline: string | null; risk: { titel: string } | null;
    }[]).map((a) => ({
      id: a.id,
      namn: a.namn,
      status: a.status,
      deadline: a.deadline,
      risktitel: a.risk?.titel ?? null,
    })),
  };
}

/* ── Räknare för listvyn ────────────────────────────────────────────────── */

export type ForslagRakning = { antal: number; beslutade: number };

export async function fetchForslagRakning(
  sessionIds: string[],
): Promise<Record<string, ForslagRakning>> {
  if (sessionIds.length === 0) return {};
  const { data, error } = await supabase
    .from("planeringsforslag")
    .select("session_id, beslut")
    .in("session_id", sessionIds);
  if (error) throw error;
  const out: Record<string, ForslagRakning> = {};
  for (const r of (data ?? []) as { session_id: string; beslut: ForslagBeslut }[]) {
    const rad = out[r.session_id] ?? { antal: 0, beslutade: 0 };
    rad.antal++;
    if (r.beslut === "beslutad") rad.beslutade++;
    out[r.session_id] = rad;
  }
  return out;
}

/* ── Deltagare (steg 0) ─────────────────────────────────────────────────── */

export type Planeringsdeltagare = {
  id: string;
  session_id: string;
  user_id: string | null;
  namn: string;
  roll: string | null;
  narvarande: boolean;
  created_at: string;
};

export async function fetchDeltagare(sessionId: string): Promise<Planeringsdeltagare[]> {
  const { data, error } = await supabase
    .from("planeringsdeltagare")
    .select("*")
    .eq("session_id", sessionId)
    .order("created_at");
  if (error) throw error;
  return (data ?? []) as Planeringsdeltagare[];
}

export async function laggTillDeltagare(input: {
  session_id: string;
  user_id: string | null;
  namn: string;
  roll: string | null;
}): Promise<Planeringsdeltagare> {
  const { data, error } = await supabase
    .from("planeringsdeltagare")
    .insert({ ...input, narvarande: true })
    .select("*")
    .single();
  if (error) throw error;
  return data as Planeringsdeltagare;
}

export async function uppdateraDeltagare(
  id: string,
  patch: Partial<Pick<Planeringsdeltagare, "namn" | "roll" | "narvarande">>,
): Promise<void> {
  const { error } = await supabase.from("planeringsdeltagare").update(patch).eq("id", id);
  if (error) throw error;
}

export async function taBortDeltagare(id: string): Promise<void> {
  const { error } = await supabase.from("planeringsdeltagare").delete().eq("id", id);
  if (error) throw error;
}

/* ── Affärsplanen med årsfallback ───────────────────────────────────────── */

export type AffarsplanFörAr = {
  /** Året datan faktiskt kommer från. Null när ingen affärsplan alls är inlagd. */
  arVisas: number | null;
  /** Sant när vi visar ett annat år än det session.ar gäller. */
  fallback: boolean;
  omraden: Malomrade[];
  mal: Affarsplansmal[];
};

/**
 * Affärsplanen gäller över flera år, så målen ligger inte alltid på sessionens år.
 * Vi tar sessionens år om det finns, annars närmaste tidigare år med data,
 * annars det lägsta år som finns. Kastar aldrig på tomt resultat.
 */
export async function fetchAffarsplanForAr(ar: number): Promise<AffarsplanFörAr> {
  const [allaOmraden, allaMal] = await Promise.all([fetchMalomraden(), fetchAffarsplansmal()]);
  const arList = Array.from(new Set(allaMal.map((m) => m.ar))).sort((a, b) => a - b);
  if (arList.length === 0) return { arVisas: null, fallback: false, omraden: [], mal: [] };

  const tidigare = arList.filter((y) => y <= ar);
  const valt = tidigare.length > 0 ? tidigare[tidigare.length - 1] : arList[0];

  return {
    arVisas: valt,
    fallback: valt !== ar,
    omraden: allaOmraden.filter((o) => o.ar === valt),
    mal: allaMal.filter((m) => m.ar === valt),
  };
}

/* ── Röstsumma ──────────────────────────────────────────────────────────── */

/** I facilitatorläge räknas handuppräckning, annars antalet individuella röster. */
export function rostAntal(f: Planeringsforslag, individuella: number): number {
  return f.roster_manuellt ?? individuella;
}

/* ── Rekommenderat antal mål (mjuk vägledning, ingen gräns) ─────────────── */

export type Malrekommendation = {
  foregaendeAr: number;
  antalForra: number;
  uppnaddaForra: number;
  teamStorlek: number;
  min: number;
  max: number;
  /** Rekommenderat antal affärsmål att arbeta vidare med. */
  affarsmalMax: number;
  motivering: string;
};

/**
 * Räknar fram ett rimligt spann för antalet mål utifrån enhetens storlek och
 * hur förra året faktiskt gick. Det är ett råd, aldrig en spärr.
 */
export async function fetchMalrekommendation(
  enhetId: string,
  ar: number,
): Promise<Malrekommendation> {
  const foregaendeAr = ar - 1;
  const [malRes, teamRes] = await Promise.all([
    supabase
      .from("verksamhetsmal")
      .select("id, avslutad_utfall")
      .eq("enhet_id", enhetId)
      .eq("ar", foregaendeAr),
    supabase
      .from("enhet_behorighet")
      .select("id", { count: "exact", head: true })
      .eq("enhet_id", enhetId),
  ]);
  if (malRes.error) throw malRes.error;

  const forra = malRes.data ?? [];
  const antalForra = forra.length;
  const uppnaddaForra = forra.filter((m) => m.avslutad_utfall === "uppnatt").length;
  const teamStorlek = teamRes.count ?? 0;

  let min = 4;
  let max = 6;
  if (teamStorlek > 0 && teamStorlek < 8) { min = 3; max = 5; }
  if (teamStorlek >= 25) { min = 5; max = 7; }

  const delarna: string[] = [];
  if (teamStorlek > 0) delarna.push(`ni är ${teamStorlek} personer i enheten`);

  if (antalForra > 0) {
    const andel = uppnaddaForra / antalForra;
    delarna.push(`${uppnaddaForra} av ${antalForra} mål nådde ända fram ${foregaendeAr}`);
    if (andel < 0.5) {
      min = Math.max(2, min - 1);
      max = Math.max(min + 1, max - 1);
    } else if (andel > 0.8 && antalForra >= max) {
      max = max + 1;
    }
  } else {
    delarna.push(`ni har inga registrerade mål från ${foregaendeAr} att luta er mot`);
  }

  const motivering = delarna.length
    ? `Utifrån att ${delarna.join(" och ")}.`
    : "Utifrån vad som brukar fungera på en enhet av er storlek.";

  return {
    foregaendeAr,
    antalForra,
    uppnaddaForra,
    teamStorlek,
    min,
    max,
    affarsmalMax: max,
    motivering,
  };
}
