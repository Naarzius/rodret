import { supabase } from "@/integrations/supabase/client";
import type { Period, Trafikljus, AktivitetStatus } from "@/lib/types";

/* ── Typer ──────────────────────────────────────────────────────────────── */

export type Organisationsenhet = {
  id: string;
  external_id: number | null;
  parent_id: string | null;
  namn: string;
  niva: number;
  sortering: number;
  chef: string | null;
  uppdrag?: string | null;
};

// "Avdelning" = organisationsenhet på nivå 3 (t.ex. Förvaltning, HR, Kund…)
export type Avdelning = {
  id: string;
  namn: string;
  beskrivning: string | null;
  sortering: number;
};

// "Enhet" = valfri organisationsenhet på nivå >= 3 med härledd avdelning_id
export type Enhet = {
  id: string;
  namn: string;
  chef: string | null;
  avdelning_id: string;
  parent_id: string | null;
  niva: number;
};

export type Malomrade = {
  id: string;
  titel: string;
  beskrivning: string | null;
  farg: string | null;
  ar: number;
  sortering: number;
};
export type Affarsplansmal = {
  id: string;
  titel: string;
  beskrivning: string | null;
  /** Ordagrann formulering ur affärsplanen. */
  affarsplan_text?: string | null;
  /** Indikatorer som affärsmålet följs upp med. */
  indikatorer?: string | null;
  ar: number;
  sortering: number;
  malomrade_id: string | null;
};
export type MalStatus = "utkast" | "inskickad" | "godkand" | "avvisad";
export const MAL_STATUS_LABEL: Record<MalStatus, string> = {
  utkast: "Utkast",
  inskickad: "Väntar på granskning",
  godkand: "Godkänt",
  avvisad: "Behöver omformuleras",
};
export type AvslutadUtfall = "uppnatt" | "delvis" | "ej_uppnatt";
export const AVSLUTAD_UTFALL_LABEL: Record<AvslutadUtfall, string> = {
  uppnatt: "Uppnått",
  delvis: "Delvis uppnått",
  ej_uppnatt: "Ej uppnått",
};
export type Verksamhetsmal = {
  id: string;
  updated_at: string;
  titel: string;
  beskrivning: string | null;
  har_hallbarhet?: boolean;
  hallbarhet_besvarad?: boolean;
  hallbarhetsomrade_id?: string | null;
  hallbarhet_bidrag?: string | null;
  hallbarhetsomrade2_id?: string | null;
  hallbarhet_bidrag2?: string | null;
  beror_malomrade_ids?: string[] | null;
  delomrade_id?: string | null;
  enhet_id: string;
  affarsplansmal_id: string | null;
  agare: string | null;
  ar: number;
  status: MalStatus;
  skapad_av: string | null;
  inskickad_at: string | null;
  granskad_at: string | null;
  granskad_av: string | null;
  avvisad_kommentar: string | null;
  avslutad_at: string | null;
  avslutad_av: string | null;
  avslutad_kommentar: string | null;
  avslutad_utfall: AvslutadUtfall | null;
  /** True när målet är satt på en övergripande nivå och kan fördelas nedåt. */
  ar_overgripande?: boolean;
  /** Satt på mål som fördelats hit från en övergripande enhets mål. */
  fordelat_fran_mal_id?: string | null;
};
export type Process = {
  id: string;
  kategori: "ledning" | "affars" | "stod" | "ovrig";
  namn: string;
  sortering: number;
};
export const PROCESS_KATEGORI_LABEL: Record<Process["kategori"], string> = {
  ledning: "Ledningsprocesser",
  affars: "Affärsprocesser",
  stod: "Stödprocesser",
  ovrig: "Övriga processer",
};
export type MalProcess = { mal_id: string; process_id: string };
export type MalKommentar = {
  id: string;
  mal_id: string;
  forfattare_id: string;
  forfattare_namn: string | null;
  typ: string;
  meddelande: string;
  created_at: string;
};
export type SystemRoll = "admin" | "controller" | "ledning" | "internkontroll_ansvarig" | "hallbarhet_ansvarig";
export type EnhetRoll = "enhetschef" | "vice_chef" | "medarbetare" | "lasare";
/** Enhetschef och vice chef har samma behörighet. */
export const arChefsroll = (roll: string | null | undefined) => roll === "enhetschef" || roll === "vice_chef";
export type UserRole = { user_id: string; role: SystemRoll };
export type Matt = {
  id: string;
  mal_id: string;
  namn: string;
  enhet_text: string | null;
  malvarde: number | null;
  sortering: number;
  utgangsvarde?: number | null;
  frekvens?: string | null;
  riktning?: string | null;
  kalla?: string | null;
  ansvarig?: string | null;
};
export type Mattvarde = {
  id: string;
  matt_id: string;
  period: Period;
  ar: number;
  varde: number | null;
  kommentar: string | null;
};
export type Aktivitet = {
  medverkande_user_ids?: string[];
  hela_teamet?: boolean;
  id: string;
  mal_id: string;
  titel: string;
  beskrivning: string | null;
  status: AktivitetStatus;
  deadline: string | null;
  ansvarig: string | null;
  /** Utsedd person med konto i Rodret (nyare sätt än fritextfältet ovan). */
  ansvarig_user_id?: string | null;
};
export type Uppfoljning = {
  id: string;
  mal_id: string;
  period: Period;
  ar: number;
  status: Trafikljus;
  kommentar: string | null;
  skapad_av: string | null;
  updated_at: string;
  klarmarkerad_at: string | null;
  klarmarkerad_av: string | null;
};

export type Ekonomikommentar = {
  id: string;
  updated_at: string;
  enhet_id: string;
  period: Period;
  ar: number;
  kommentar: string | null;
  skapad_av: string | null;
  klarmarkerad_at: string | null;
  klarmarkerad_av: string | null;
};


export type EnhetUppfoljning = {
  id: string;
  enhet_id: string;
  period: Period;
  ar: number;
  inskickad_at: string | null;
  inskickad_av: string | null;
  overgripande_kommentar: string | null;
  overgripande_klarmarkerad_at: string | null;
  overgripande_klarmarkerad_av: string | null;
  overgripande_ekonomi_kommentar: string | null;
  overgripande_ekonomi_klarmarkerad_at: string | null;
  overgripande_ekonomi_klarmarkerad_av: string | null;
};


export type Profil = {
  id: string;
  namn: string | null;
  epost: string | null;
};

export type EnhetBehorighet = {
  id: string;
  user_id: string;
  enhet_id: string;
  roll: EnhetRoll;
  /** Endast relevant för enhetschef – den chef som formellt äger enheten. */
  huvudansvarig?: boolean;
  /** Tillval: medarbetaren får registrera och redigera enhetens mål. */
  kan_redigera_mal?: boolean;
  /** Tillval: medarbetaren får utföra enhetens internkontroll. */
  kan_internkontroll?: boolean;
  kan_se_hela_org?: boolean;
};

/* ── Hjälpare ───────────────────────────────────────────────────────────── */

/** Hitta närmaste förfader på nivå 3 (avdelningen som enheten tillhör). */
function findAvdelningAncestor(
  node: Organisationsenhet,
  byId: Map<string, Organisationsenhet>,
): string {
  let cur: Organisationsenhet | undefined = node;
  while (cur && cur.niva > 3) {
    if (!cur.parent_id) break;
    cur = byId.get(cur.parent_id);
  }
  return cur?.niva === 3 ? cur.id : node.id;
}

/** Returnera alla ättlingar (inkl. self) i trädet. */
export function descendantsOf(
  rootId: string,
  all: Organisationsenhet[],
): Set<string> {
  const childrenByParent = new Map<string, string[]>();
  for (const o of all) {
    if (o.parent_id) {
      const arr = childrenByParent.get(o.parent_id) ?? [];
      arr.push(o.id);
      childrenByParent.set(o.parent_id, arr);
    }
  }
  const result = new Set<string>();
  const stack = [rootId];
  while (stack.length) {
    const id = stack.pop()!;
    if (result.has(id)) continue;
    result.add(id);
    for (const c of childrenByParent.get(id) ?? []) stack.push(c);
  }
  return result;
}

/* ── Organisationsenheter ───────────────────────────────────────────────── */

export async function fetchOrganisationsenheter(): Promise<Organisationsenhet[]> {
  const { data, error } = await supabase
    .from("organisationsenhet")
    .select("id, external_id, parent_id, namn, niva, sortering, chef, uppdrag")
    .order("niva")
    .order("sortering")
    .order("namn");
  if (error) throw error;
  return (data ?? []) as Organisationsenhet[];
}

/** Härled "avdelningar" = alla nivå-3-enheter. */
export async function fetchAvdelningar(): Promise<Avdelning[]> {
  const orgs = await fetchOrganisationsenheter();
  return orgs
    .filter((o) => o.niva === 3)
    .map((o) => ({
      id: o.id,
      namn: o.namn,
      beskrivning: null,
      sortering: o.sortering,
    }));
}

/** Härled "enheter" = alla nivå >= 3-enheter med avdelning_id (närmaste niva=3-förfader). */
export async function fetchEnheter(): Promise<Enhet[]> {
  const orgs = await fetchOrganisationsenheter();
  const byId = new Map(orgs.map((o) => [o.id, o]));
  return orgs
    .filter((o) => o.niva >= 3)
    .map((o) => ({
      id: o.id,
      namn: o.namn,
      chef: o.chef,
      parent_id: o.parent_id,
      niva: o.niva,
      avdelning_id: findAvdelningAncestor(o, byId),
    }));
}

/* ── Affärsmål ─────────────────────────────────────────────────────── */

/* ── Målområden ────────────────────────────────────────────────────────── */

export async function fetchMalomraden(ar?: number): Promise<Malomrade[]> {
  let q = supabase.from("malomrade").select("*").order("sortering");
  if (ar) q = q.eq("ar", ar);
  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []) as Malomrade[];
}

/* ── Affärsmål ─────────────────────────────────────────────────────── */

export async function fetchAffarsplansmal(ar?: number): Promise<Affarsplansmal[]> {
  let q = supabase.from("affarsplansmal").select("*").order("sortering");
  if (ar) q = q.eq("ar", ar);
  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []) as Affarsplansmal[];
}

/* ── Verksamhetsmål ─────────────────────────────────────────────────────── */

export async function fetchVerksamhetsmal(ar?: number): Promise<Verksamhetsmal[]> {
  let q = supabase.from("verksamhetsmal").select("*").order("titel");
  if (ar) q = q.eq("ar", ar);
  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []) as Verksamhetsmal[];
}

/**
 * Fördela ett övergripande mål till valda underenheter. Idempotent: enheter som
 * redan fått målet hoppas över, så fördelningen kan köras om med fler enheter.
 */
export async function fordelaOvergripandeMal(
  malId: string,
  enhetIds: string[],
): Promise<{ skapade: number; hoppade: number }> {
  const { data, error } = await supabase.rpc("fordela_overgripande_mal", {
    _mal_id: malId,
    _enhet_ids: enhetIds,
  });
  if (error) throw error;
  const r = (data ?? {}) as { skapade?: number; hoppade?: number };
  return { skapade: r.skapade ?? 0, hoppade: r.hoppade ?? 0 };
}

/** Markera/avmarkera ett mål som övergripande. */
export async function sattOvergripande(malId: string, varde: boolean): Promise<void> {
  const { error } = await supabase
    .from("verksamhetsmal")
    .update({ ar_overgripande: varde })
    .eq("id", malId);
  if (error) throw error;
}

export async function fetchVerksamhetsmalById(id: string): Promise<Verksamhetsmal | null> {
  const { data, error } = await supabase
    .from("verksamhetsmal")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return (data ?? null) as Verksamhetsmal | null;
}

/* ── Mått ───────────────────────────────────────────────────────────────── */

export async function fetchMattForMal(malId: string): Promise<Matt[]> {
  const { data, error } = await supabase
    .from("matt")
    .select("*")
    .eq("mal_id", malId)
    .order("sortering");
  if (error) throw error;
  return (data ?? []) as Matt[];
}

export async function fetchMattvardenForMal(
  malId: string,
  ar: number,
): Promise<Mattvarde[]> {
  const { data, error } = await supabase
    .from("mattvarde")
    .select("*, matt!inner(mal_id)")
    .eq("matt.mal_id", malId)
    .eq("ar", ar);
  if (error) throw error;
  return (data ?? []) as unknown as Mattvarde[];
}

/* ── Aktiviteter ────────────────────────────────────────────────────────── */

export async function fetchAktiviteterForMal(malId: string): Promise<Aktivitet[]> {
  const { data, error } = await supabase
    .from("aktivitet")
    .select("*")
    .eq("mal_id", malId)
    .order("deadline", { nullsFirst: false })
    .order("created_at", { ascending: true })
    .order("id", { ascending: true });

  if (error) throw error;
  return (data ?? []) as Aktivitet[];
}

/** Hämtar aktiviteter för flera mål samtidigt (används för planeringsöversikten). */
export async function fetchAktiviteterForMalIds(malIds: string[]): Promise<Aktivitet[]> {
  if (malIds.length === 0) return [];
  const { data, error } = await supabase
    .from("aktivitet")
    .select("*")
    .in("mal_id", malIds)
    .order("created_at", { ascending: true })
    .order("id", { ascending: true });

  if (error) throw error;
  return (data ?? []) as Aktivitet[];
}

/* ── Uppföljningar ──────────────────────────────────────────────────────── */

export async function fetchUppfoljningarForMal(malId: string): Promise<Uppfoljning[]> {
  const { data, error } = await supabase
    .from("uppfoljning")
    .select("*")
    .eq("mal_id", malId)
    .order("ar", { ascending: false })
    .order("period");
  if (error) throw error;
  return (data ?? []) as Uppfoljning[];
}

export async function fetchUppfoljningarForPeriod(
  ar: number,
  period: Period,
): Promise<Uppfoljning[]> {
  const { data, error } = await supabase
    .from("uppfoljning")
    .select("*")
    .eq("ar", ar)
    .eq("period", period);
  if (error) throw error;
  return (data ?? []) as Uppfoljning[];
}

/* ── Ekonomikommentarer ─────────────────────────────────────────────────── */

export async function fetchEkonomikommentar(
  enhetId: string,
  ar: number,
  period: Period,
): Promise<Ekonomikommentar | null> {
  const { data, error } = await supabase
    .from("ekonomikommentar")
    .select("*")
    .eq("enhet_id", enhetId)
    .eq("ar", ar)
    .eq("period", period)
    .maybeSingle();
  if (error) throw error;
  return (data ?? null) as Ekonomikommentar | null;
}

export async function fetchEkonomikommentarerForPeriod(
  ar: number,
  period: Period,
): Promise<Ekonomikommentar[]> {
  const { data, error } = await supabase
    .from("ekonomikommentar")
    .select("*")
    .eq("ar", ar)
    .eq("period", period);
  if (error) throw error;
  return (data ?? []) as Ekonomikommentar[];
}

/* ── Enhet-uppföljning (per enhet inlämnad) ─────────────────────────────── */

export async function fetchEnhetUppfoljningarForPeriod(
  ar: number,
  period: Period,
): Promise<EnhetUppfoljning[]> {
  const { data, error } = await supabase
    .from("enhet_uppfoljning")
    .select("*")
    .eq("ar", ar)
    .eq("period", period);
  if (error) throw error;
  return (data ?? []) as EnhetUppfoljning[];
}

export async function markEnhetKlar(
  enhetId: string,
  period: Period,
  ar: number,
  userId: string | null,
): Promise<void> {
  const { error } = await supabase.from("enhet_uppfoljning").upsert(
    {
      enhet_id: enhetId,
      period,
      ar,
      inskickad_at: new Date().toISOString(),
      inskickad_av: userId,
    },
    { onConflict: "enhet_id,period,ar" },
  );
  if (error) throw error;
}

export async function unmarkEnhetKlar(
  enhetId: string,
  period: Period,
  ar: number,
): Promise<void> {
  const { error } = await supabase
    .from("enhet_uppfoljning")
    .update({ inskickad_at: null, inskickad_av: null })
    .eq("enhet_id", enhetId)
    .eq("period", period)
    .eq("ar", ar);
  if (error) throw error;
}

export type OvergripandeFalt = "mal" | "ekonomi";

export async function saveOvergripandeKommentar(
  enhetId: string,
  period: Period,
  ar: number,
  kommentar: string,
  falt: OvergripandeFalt = "mal",
): Promise<void> {
  const { error } = await supabase.from("enhet_uppfoljning").upsert(
    {
      enhet_id: enhetId,
      period,
      ar,
      ...(falt === "mal"
        ? { overgripande_kommentar: kommentar }
        : { overgripande_ekonomi_kommentar: kommentar }),
    },
    { onConflict: "enhet_id,period,ar" },
  );
  if (error) throw error;
}

export async function markOvergripandeKlar(
  enhetId: string,
  period: Period,
  ar: number,
  userId: string | null,
  kommentar: string,
  falt: OvergripandeFalt = "mal",
): Promise<void> {
  // Först: säkerställ raden finns och texten är sparad (utan att triggern nollställer klar).
  await saveOvergripandeKommentar(enhetId, period, ar, kommentar, falt);
  const nu = new Date().toISOString();
  const { error } = await supabase
    .from("enhet_uppfoljning")
    .update(
      falt === "mal"
        ? { overgripande_klarmarkerad_at: nu, overgripande_klarmarkerad_av: userId }
        : {
            overgripande_ekonomi_klarmarkerad_at: nu,
            overgripande_ekonomi_klarmarkerad_av: userId,
          },
    )
    .eq("enhet_id", enhetId)
    .eq("period", period)
    .eq("ar", ar);
  if (error) throw error;
}

export async function unmarkOvergripandeKlar(
  enhetId: string,
  period: Period,
  ar: number,
  falt: OvergripandeFalt = "mal",
): Promise<void> {
  const { error } = await supabase
    .from("enhet_uppfoljning")
    .update(
      falt === "mal"
        ? { overgripande_klarmarkerad_at: null, overgripande_klarmarkerad_av: null }
        : {
            overgripande_ekonomi_klarmarkerad_at: null,
            overgripande_ekonomi_klarmarkerad_av: null,
          },
    )
    .eq("enhet_id", enhetId)
    .eq("period", period)
    .eq("ar", ar);
  if (error) throw error;
}


/* ── Påminnelser (inlämning) ────────────────────────────────────────────── */

/**
 * Skicka in-app-påminnelse till enhetens chefer och vice chefer.
 * Administrativ åtkomst och läsbehörighet är inte inlämningsansvar.
 * Returnerar antal mottagare.
 */
export async function sendPaminnelseTillEnhet(
  enhetId: string,
  enhetNamn: string,
  period: Period,
  ar: number,
  actorNamn: string | null,
): Promise<number> {
  // Names are resolved by the authenticated RPC, never trusted as actor identity.
  const { data, error } = await supabase.rpc("paminn_enhetsinlamning", { _enhet: enhetId, _period: period, _ar: ar });
  if (error) throw error;
  return data ?? 0;
}





/* ── Behörigheter & profiler ────────────────────────────────────────────── */

export async function fetchProfiler(): Promise<Profil[]> {
  const { data, error } = await supabase
    .from("profiles")
    .select("id, namn, epost")
    .order("namn");
  if (error) throw error;
  return (data ?? []) as Profil[];
}

export async function fetchMinaBehorigheter(userId: string): Promise<EnhetBehorighet[]> {
  const { data, error } = await supabase
    .from("enhet_behorighet")
    .select("id, user_id, enhet_id, roll, huvudansvarig, kan_redigera_mal, kan_internkontroll, kan_se_hela_org")
    .eq("user_id", userId);
  if (error) throw error;
  return (data ?? []) as EnhetBehorighet[];
}

export async function fetchAllaBehorigheter(): Promise<EnhetBehorighet[]> {
  const { data, error } = await supabase
    .from("enhet_behorighet")
    .select("id, user_id, enhet_id, roll, huvudansvarig, kan_redigera_mal, kan_internkontroll, kan_se_hela_org");
  if (error) throw error;
  return (data ?? []) as EnhetBehorighet[];
}

export async function isAdmin(userId: string): Promise<boolean> {
  const { data, error } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .eq("role", "admin")
    .maybeSingle();
  if (error) return false;
  return !!data;
}

export async function isGranskare(userId: string): Promise<boolean> {
  if (await isAdmin(userId)) return true;
  const { data, error } = await supabase
    .from("affarsplan_grupp")
    .select("user_id")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) return false;
  return !!data;
}

export async function fetchAffarsplanGrupp(): Promise<{ user_id: string }[]> {
  const { data, error } = await supabase
    .from("affarsplan_grupp")
    .select("user_id");
  if (error) throw error;
  return (data ?? []) as { user_id: string }[];
}

export async function addAffarsplanMedlem(userId: string, tillaggdAv: string) {
  const { error } = await supabase
    .from("affarsplan_grupp")
    .insert({ user_id: userId, tillagd_av: tillaggdAv });
  if (error) throw error;
}

export async function removeAffarsplanMedlem(userId: string) {
  const { error } = await supabase
    .from("affarsplan_grupp")
    .delete()
    .eq("user_id", userId);
  if (error) throw error;
}


/** Beräknar samtliga enheter (nivå >=3) som användaren kan hantera (inkl. ärvda). */
export function harvestAccessibleEnheter(
  behorigheter: EnhetBehorighet[],
  orgs: Organisationsenhet[],
  admin: boolean,
): Set<string> {
  if (admin) return new Set(orgs.map((o) => o.id));
  const result = new Set<string>();
  for (const b of behorigheter) {
    for (const id of descendantsOf(b.enhet_id, orgs)) result.add(id);
  }
  return result;
}

/** Enheter där användaren får registrera och redigera mål. */
export function harvestMalEnheter(
  behorigheter: EnhetBehorighet[],
  orgs: Organisationsenhet[],
  admin: boolean,
): Set<string> {
  if (admin) return new Set(orgs.map((o) => o.id));
  const result = new Set<string>();
  for (const b of behorigheter) {
    if (!arChefsroll(b.roll) && !b.kan_redigera_mal) continue;
    for (const id of descendantsOf(b.enhet_id, orgs)) result.add(id);
  }
  return result;
}

/** Enheter där användaren får arbeta med internkontrollen. */
export function harvestIkEnheter(
  behorigheter: EnhetBehorighet[],
  orgs: Organisationsenhet[],
  admin: boolean,
): Set<string> {
  if (admin) return new Set(orgs.map((o) => o.id));
  const result = new Set<string>();
  for (const b of behorigheter) {
    if (!arChefsroll(b.roll) && !b.kan_internkontroll) continue;
    for (const id of descendantsOf(b.enhet_id, orgs)) result.add(id);
  }
  return result;
}

/** Enheter där användaren är enhetschef (ärvs nedåt i trädet). */
export function harvestChefEnheter(
  behorigheter: EnhetBehorighet[],
  orgs: Organisationsenhet[],
  admin: boolean,
): Set<string> {
  if (admin) return new Set(orgs.map((o) => o.id));
  const result = new Set<string>();
  for (const b of behorigheter) {
    if (!arChefsroll(b.roll)) continue;
    for (const id of descendantsOf(b.enhet_id, orgs)) result.add(id);
  }
  return result;
}

/* ── Team ──────────────────────────────────────────────────────────────── */

export type Teammedlem = EnhetBehorighet & {
  namn: string | null;
  epost: string | null;
};

/** Alla med behörighet direkt på enheten, med profiluppgifter. */
export async function fetchTeam(enhetId: string): Promise<Teammedlem[]> {
  const { data, error } = await supabase
    .from("enhet_behorighet")
    .select("id, user_id, enhet_id, roll, huvudansvarig, kan_redigera_mal, kan_internkontroll, kan_se_hela_org")
    .eq("enhet_id", enhetId);
  if (error) throw error;
  const rader = (data ?? []) as EnhetBehorighet[];
  if (rader.length === 0) return [];

  const { data: profiler } = await supabase
    .from("profiles")
    .select("id, namn, epost")
    .in("id", rader.map((r) => r.user_id));
  const byId = new Map((profiler ?? []).map((p) => [p.id as string, p]));

  return rader
    .map((r) => ({
      ...r,
      namn: (byId.get(r.user_id)?.namn as string | null) ?? null,
      epost: (byId.get(r.user_id)?.epost as string | null) ?? null,
    }))
    .sort((a, b) => {
      const rank = (t: Teammedlem) => (t.roll === "enhetschef" ? 0 : t.roll === "vice_chef" ? 1 : t.roll === "medarbetare" ? 2 : 3);
      return rank(a) - rank(b) || (a.namn ?? "").localeCompare(b.namn ?? "", "sv");
    });
}

export async function laggTillTeammedlem(
  enhetId: string,
  userId: string,
  roll: EnhetRoll,
  extra: { kan_redigera_mal?: boolean; kan_internkontroll?: boolean; kan_se_hela_org?: boolean } = {},
): Promise<void> {
  const { error } = await supabase
    .from("enhet_behorighet")
    .insert({ enhet_id: enhetId, user_id: userId, roll, ...extra });
  if (error) throw error;
}

export async function uppdateraTeammedlem(
  id: string,
  patch: { roll?: EnhetRoll; kan_redigera_mal?: boolean; kan_internkontroll?: boolean; kan_se_hela_org?: boolean },
): Promise<void> {
  const { error } = await supabase.from("enhet_behorighet").update(patch).eq("id", id);
  if (error) throw error;
}

export async function taBortTeammedlem(id: string): Promise<void> {
  const { error } = await supabase.from("enhet_behorighet").delete().eq("id", id);
  if (error) throw error;
}

/* ── Processer ─────────────────────────────────────────────────────────── */

export async function fetchProcesser(): Promise<Process[]> {
  const { data, error } = await supabase
    .from("process")
    .select("*")
    .order("sortering");
  if (error) throw error;
  return (data ?? []) as Process[];
}

export async function fetchMalProcesser(malId: string): Promise<MalProcess[]> {
  const { data, error } = await supabase
    .from("mal_process")
    .select("mal_id, process_id")
    .eq("mal_id", malId);
  if (error) throw error;
  return (data ?? []) as MalProcess[];
}

export async function fetchAllaMalProcesser(): Promise<MalProcess[]> {
  const { data, error } = await supabase.from("mal_process").select("mal_id, process_id");
  if (error) throw error;
  return (data ?? []) as MalProcess[];
}

/* ── Ansvariga på mål (kopplade till användarkonton) ───────────────────── */

export type MalAnsvarigVal = { user_id: string; huvudansvarig: boolean };
export type MalAnsvarig = MalAnsvarigVal & { id: string; mal_id: string };

export async function fetchMalAnsvariga(malId: string): Promise<MalAnsvarig[]> {
  const { data, error } = await supabase
    .from("mal_ansvarig")
    .select("id, mal_id, user_id, huvudansvarig")
    .eq("mal_id", malId)
    .order("huvudansvarig", { ascending: false });
  if (error) throw error;
  return (data ?? []) as MalAnsvarig[];
}

export async function fetchAllaMalAnsvariga(): Promise<MalAnsvarig[]> {
  const { data, error } = await supabase
    .from("mal_ansvarig")
    .select("id, mal_id, user_id, huvudansvarig");
  if (error) throw error;
  return (data ?? []) as MalAnsvarig[];
}

/** Ersätt målets ansvariga med den angivna listan. */
export async function saveMalAnsvariga(
  malId: string,
  ansvariga: MalAnsvarigVal[],
): Promise<void> {
  const { error: delErr } = await supabase.from("mal_ansvarig").delete().eq("mal_id", malId);
  if (delErr) throw delErr;
  if (ansvariga.length === 0) return;
  const rader = ansvariga.map((a) => ({
    mal_id: malId,
    user_id: a.user_id,
    huvudansvarig: a.huvudansvarig,
  }));
  const { error } = await supabase.from("mal_ansvarig").insert(rader);
  if (error) throw error;
}

/* ── Kommentarer ───────────────────────────────────────────────────────── */

export async function fetchKommentarerForMal(malId: string): Promise<MalKommentar[]> {
  const { data, error } = await supabase
    .from("mal_kommentar")
    .select("*")
    .eq("mal_id", malId)
    .order("created_at");
  if (error) throw error;
  return (data ?? []) as MalKommentar[];
}

/* ── Roller ────────────────────────────────────────────────────────────── */

export async function fetchAllaRoller(): Promise<UserRole[]> {
  const { data, error } = await supabase.from("user_roles").select("user_id, role");
  if (error) throw error;
  return (data ?? []) as UserRole[];
}


/** Verksamhetsstrateg/internkontrollansvarig (eller admin) – styr koncernvy och årsavslut. */
export async function isHallbarhetsansvarig(userId: string): Promise<boolean> {
  const { data, error } = await supabase.rpc("ar_hallbarhetsansvarig", { _user_id: userId });
  if (error) return false;
  return !!data;
}

export async function isIkAnsvarig(userId: string): Promise<boolean> {
  const { data, error } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .in("role", ["admin", "internkontroll_ansvarig", "controller"]);
  if (error) return false;
  return (data ?? []).length > 0;
}

/* ── Måluppfyllelse ─────────────────────────────────────────────────────── */

export type Maluppfyllelse = {
  totalt: number;
  uppnadda: number;
  delvis: number;
  ejUppnadda: number;
  kvar: number;
  procent: number;
};

/**
 * Räknar hur många mål som är avslutade med utfallet "Uppnått".
 * Procenten räknas på samtliga mål i urvalet, inte bara de avslutade.
 */
export function raknaMaluppfyllelse(
  mal: { avslutad_at: string | null; avslutad_utfall: AvslutadUtfall | null }[],
): Maluppfyllelse {
  let uppnadda = 0;
  let delvis = 0;
  let ejUppnadda = 0;
  for (const m of mal) {
    if (!m.avslutad_at) continue;
    if (m.avslutad_utfall === "uppnatt") uppnadda++;
    else if (m.avslutad_utfall === "delvis") delvis++;
    else if (m.avslutad_utfall === "ej_uppnatt") ejUppnadda++;
  }
  const totalt = mal.length;
  return {
    totalt,
    uppnadda,
    delvis,
    ejUppnadda,
    kvar: totalt - uppnadda - delvis - ejUppnadda,
    procent: totalt > 0 ? Math.round((uppnadda / totalt) * 100) : 0,
  };
}

/* ── Framtidsbild per enhet och år ──────────────────────────────────────── */

export type Framtidsbild = {
  id: string;
  enhet_id: string;
  ar: number;
  text: string | null;
  updated_at: string;
};

export async function fetchFramtidsbilder(ar: number): Promise<Framtidsbild[]> {
  const { data, error } = await supabase
    .from("enhet_framtidsbild")
    .select("*")
    .eq("ar", ar);
  if (error) throw error;
  return (data ?? []) as Framtidsbild[];
}

export async function sparaFramtidsbild(
  enhetId: string,
  ar: number,
  text: string,
): Promise<void> {
  const { data: auth } = await supabase.auth.getUser();
  const { error } = await supabase
    .from("enhet_framtidsbild")
    .upsert(
      { enhet_id: enhetId, ar, text, uppdaterad_av: auth?.user?.id ?? null },
      { onConflict: "enhet_id,ar" },
    );
  if (error) throw error;
}
