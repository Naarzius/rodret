import { supabase } from "@/integrations/supabase/client";
import { fetchForsenadeAktiviteter, fetchForfallnaIkPoster } from "@/lib/hem-insikter";

/* ── Typer ──────────────────────────────────────────────────────────────── */

export type DoKolumn = {
  id: string;
  namn: string;
  sortering: number;
  ar_klar: boolean;
};

export type LankTyp = "mal" | "aktivitet" | "risk" | "atgard" | "kontrollmoment" | null;

/** 1 = hög, 2 = normal, 3 = låg. */
export type Prioritet = 1 | 2 | 3;

export const PRIORITETER: { varde: Prioritet; etikett: string; kort: string }[] = [
  { varde: 1, etikett: "Hög prioritet", kort: "Hög" },
  { varde: 2, etikett: "Normal prioritet", kort: "Normal" },
  { varde: 3, etikett: "Låg prioritet", kort: "Låg" },
];

export type DoKort = {
  id: string;
  kolumn_id: string;
  titel: string;
  beskrivning: string | null;
  deadline: string | null;
  sortering: number;
  prioritet: Prioritet;
  /** Vem i teamet kortet är tilldelat (endast delade enhetsboards). */
  tilldelad_user_id?: string | null;
  kalla: "egen" | "auto";
  auto_nyckel: string | null;
  lank_typ: LankTyp;
  lank_id: string | null;
  klar_at: string | null;
};

export type DoCheckpunkt = {
  id: string;
  kort_id: string;
  text: string;
  klar: boolean;
  sortering: number;
};

export const STANDARD_KOLUMNER = ["Att göra", "Pågående", "Klart"];

/* ── Boards ─────────────────────────────────────────────────────────────── */

export type DoBoardMeta = {
  id: string;
  namn: string;
  farg: string | null;
  sortering: number;
  ar_standard: boolean;
  /** Satt = delad board för enheten. Null = personlig board. */
  enhet_id: string | null;
  /** Gemensam board öppen för hela teamet (även nya medlemmar). */
  hela_teamet: boolean;
};

const BOARD_FALT = "id, namn, farg, sortering, ar_standard, enhet_id, hela_teamet";

/**
 * Personliga boards + delade enhetsboards där användaren är med
 * (hela teamet, deltagare eller skapare).
 */
export async function fetchBoards(userId: string, enhetIds: string[] = []): Promise<DoBoardMeta[]> {
  const { data, error } = await supabase
    .from("do_board")
    .select(BOARD_FALT)
    .eq("user_id", userId)
    .is("enhet_id", null)
    .order("sortering");
  if (error) throw error;
  const personliga = (data ?? []) as DoBoardMeta[];

  if (enhetIds.length === 0) return personliga;

  const { data: delade, error: delatFel } = await supabase
    .from("do_board")
    .select(`${BOARD_FALT}, user_id, do_board_deltagare(user_id)`)
    .in("enhet_id", enhetIds)
    .order("sortering");
  if (delatFel) throw delatFel;

  const synliga = ((delade ?? []) as unknown as (DoBoardMeta & {
    user_id: string;
    do_board_deltagare: { user_id: string }[];
  })[])
    .filter(
      (b) =>
        b.hela_teamet ||
        b.user_id === userId ||
        (b.do_board_deltagare ?? []).some((d) => d.user_id === userId),
    )
    .map(({ do_board_deltagare: _d, user_id: _u, ...b }) => b as DoBoardMeta);

  return [...personliga, ...synliga];
}

/** Ser till att användaren alltid har minst en board. */
export async function sakerstallBoards(userId: string, enhetIds: string[] = []): Promise<DoBoardMeta[]> {
  const befintliga = await fetchBoards(userId, enhetIds);
  if (befintliga.length > 0) return befintliga;
  const { error } = await supabase
    .from("do_board")
    .insert({ user_id: userId, namn: "Min do-board", sortering: 0, ar_standard: true });
  // 23505 = någon annan flik hann skapa den samtidigt – då finns den redan.
  if (error && error.code !== "23505") throw error;
  return fetchBoards(userId, enhetIds);
}

export async function skapaBoard(
  userId: string,
  namn: string,
  sortering: number,
  farg?: string | null,
  enhetId?: string | null,
  deltagare?: { helaTeamet: boolean; userIds: string[] },
) {
  const { data, error } = await supabase
    .from("do_board")
    .insert({
      user_id: userId,
      namn,
      sortering,
      farg: farg ?? null,
      enhet_id: enhetId ?? null,
      hela_teamet: deltagare ? deltagare.helaTeamet : true,
    })
    .select("id")
    .single();
  if (error) throw error;
  const id = data.id as string;
  if (enhetId && deltagare && !deltagare.helaTeamet) {
    await sattBoardDeltagare(id, false, deltagare.userIds);
  }
  return id;
}

export async function fetchBoardDeltagare(boardId: string): Promise<string[]> {
  const { data, error } = await supabase
    .from("do_board_deltagare")
    .select("user_id")
    .eq("board_id", boardId);
  if (error) throw error;
  return (data ?? []).map((d) => d.user_id as string);
}

/** Sätter vilka som är med i en gemensam board. */
export async function sattBoardDeltagare(boardId: string, helaTeamet: boolean, userIds: string[]) {
  const u = await supabase.from("do_board").update({ hela_teamet: helaTeamet }).eq("id", boardId);
  if (u.error) throw u.error;
  const d = await supabase.from("do_board_deltagare").delete().eq("board_id", boardId);
  if (d.error) throw d.error;
  if (!helaTeamet && userIds.length > 0) {
    const i = await supabase
      .from("do_board_deltagare")
      .insert(userIds.map((user_id) => ({ board_id: boardId, user_id })));
    if (i.error) throw i.error;
  }
}

export async function uppdateraBoard(id: string, patch: { namn?: string; farg?: string | null }) {
  const { error } = await supabase.from("do_board").update(patch).eq("id", id);
  if (error) throw error;
}

export async function sattStandardBoard(userId: string, id: string) {
  const a = await supabase.from("do_board").update({ ar_standard: false }).eq("user_id", userId);
  if (a.error) throw a.error;
  const b = await supabase.from("do_board").update({ ar_standard: true }).eq("id", id);
  if (b.error) throw b.error;
}

export async function raderaBoard(id: string) {
  const { error } = await supabase.from("do_board").delete().eq("id", id);
  if (error) throw error;
}

/* ── Kolumner ───────────────────────────────────────────────────────────── */

export async function fetchKolumner(_userId: string, boardId: string): Promise<DoKolumn[]> {
  const { data, error } = await supabase
    .from("do_kolumn")
    .select("id, namn, sortering, ar_klar")
    .eq("board_id", boardId)
    .order("sortering");
  if (error) throw error;
  return (data ?? []) as DoKolumn[];
}

/** Skapar standardkolumnerna första gången en board öppnas. */
export async function sakerstallKolumner(userId: string, boardId: string): Promise<DoKolumn[]> {
  const befintliga = await fetchKolumner(userId, boardId);
  if (befintliga.length > 0) return befintliga;
  // Görs i databasen med lås så att två samtidiga anrop inte skapar dubbletter.
  const { error } = await supabase.rpc("sakerstall_do_kolumner", { _board_id: boardId });
  if (error) throw error;
  return fetchKolumner(userId, boardId);
}

export async function skapaKolumn(userId: string, boardId: string, namn: string, sortering: number) {
  const { error } = await supabase
    .from("do_kolumn")
    .insert({ user_id: userId, board_id: boardId, namn, sortering });
  if (error) throw error;
}


export async function bytKolumnnamn(id: string, namn: string) {
  const { error } = await supabase.from("do_kolumn").update({ namn }).eq("id", id);
  if (error) throw error;
}

export async function sattKlarKolumn(_userId: string, boardId: string, id: string) {
  const a = await supabase
    .from("do_kolumn")
    .update({ ar_klar: false })
    .eq("board_id", boardId);
  if (a.error) throw a.error;

  const b = await supabase.from("do_kolumn").update({ ar_klar: true }).eq("id", id);
  if (b.error) throw b.error;
}

export async function raderaKolumn(id: string) {
  const { error } = await supabase.from("do_kolumn").delete().eq("id", id);
  if (error) throw error;
}

export async function flyttaKolumn(id: string, sortering: number) {
  const { error } = await supabase.from("do_kolumn").update({ sortering }).eq("id", id);
  if (error) throw error;
}

/* ── Kort ───────────────────────────────────────────────────────────────── */

export async function fetchKort(userId: string, kolumnIds?: string[]): Promise<DoKort[]> {
  const bas = supabase
    .from("do_kort")
    .select(
      "id, kolumn_id, titel, beskrivning, deadline, sortering, prioritet, kalla, auto_nyckel, lank_typ, lank_id, klar_at, tilldelad_user_id",
    );
  // Board-scope (delade enhetsboards visar hela teamets kort), annars egna kort.
  const fraga = kolumnIds ? bas.in("kolumn_id", kolumnIds) : bas.eq("user_id", userId);
  const { data, error } = await fraga.order("prioritet").order("sortering");
  if (error) throw error;
  return (data ?? []) as DoKort[];
}

export async function skapaKort(
  userId: string,
  kort: {
    kolumn_id: string;
    titel: string;
    beskrivning?: string | null;
    deadline?: string | null;
    sortering?: number;
    prioritet?: Prioritet;
    lank_typ?: LankTyp;
    lank_id?: string | null;
    tilldelad_user_id?: string | null;
  },
) {
  const { data, error } = await supabase
    .from("do_kort")
    .insert({ user_id: userId, kalla: "egen", ...kort })
    .select("id")
    .single();
  if (error) throw error;
  return data.id as string;
}

export async function uppdateraKort(
  id: string,
  patch: Partial<
    Pick<
      DoKort,
      | "titel"
      | "beskrivning"
      | "deadline"
      | "kolumn_id"
      | "sortering"
      | "prioritet"
      | "klar_at"
      | "lank_typ"
      | "lank_id"
      | "tilldelad_user_id"
    >
  >,
) {
  const { error } = await supabase.from("do_kort").update(patch).eq("id", id);
  if (error) throw error;
}

export async function raderaKort(id: string) {
  const { error } = await supabase.from("do_kort").delete().eq("id", id);
  if (error) throw error;
}

/* ── Checkpunkter ───────────────────────────────────────────────────────── */

export async function fetchCheckpunkter(userId: string, kortIds?: string[]): Promise<DoCheckpunkt[]> {
  const bas = supabase.from("do_checkpunkt").select("id, kort_id, text, klar, sortering");
  const fraga = kortIds ? bas.in("kort_id", kortIds) : bas.eq("user_id", userId);
  const { data, error } = await fraga.order("sortering");
  if (error) throw error;
  return (data ?? []) as DoCheckpunkt[];
}

export async function skapaCheckpunkt(userId: string, kortId: string, text: string, sortering: number) {
  const { error } = await supabase
    .from("do_checkpunkt")
    .insert({ user_id: userId, kort_id: kortId, text, sortering });
  if (error) throw error;
}

export async function sattCheckpunkt(id: string, klar: boolean) {
  const { error } = await supabase.from("do_checkpunkt").update({ klar }).eq("id", id);
  if (error) throw error;
}

export async function raderaCheckpunkt(id: string) {
  const { error } = await supabase.from("do_checkpunkt").delete().eq("id", id);
  if (error) throw error;
}

/* ── Automatiska kort ───────────────────────────────────────────────────── */

type AutoKort = {
  auto_nyckel: string;
  titel: string;
  beskrivning: string | null;
  deadline: string | null;
  lank_typ: LankTyp;
  lank_id: string | null;
};

/**
 * Bygger de systemgenererade uppgifterna för användaren:
 * avvisade mål, utkast, försenade aktiviteter och förfallna internkontrollposter.
 */
export async function byggAutoKort(userId: string, enhetIds: Set<string>): Promise<AutoKort[]> {
  // Strikt personligt: bara enheter användaren själv ansvarar för.
  // (Tom mängd = inga enhetsbaserade kort, bara det man själv skapat.)
  const inomScope = (enhetId: string) => enhetIds.has(enhetId);

  // Bara det aktiva verksamhetsårets saker — stängda år ger inga kort.
  const { data: arRader } = await supabase.from("verksamhetsar").select("ar").eq("status", "aktiv");
  const aktiva = (arRader ?? []).map((r) => r.ar as number);
  const ar = aktiva.length > 0 ? Math.max(...aktiva) : new Date().getFullYear();

  const [malRes, forsenade, ikPoster, uppgifter, aktiviteter] = await Promise.all([
    supabase
      .from("verksamhetsmal")
      .select("id, titel, status, enhet_id, avvisad_kommentar, skapad_av")
      .eq("ar", ar)
      .in("status", ["avvisad", "utkast"]),
    fetchForsenadeAktiviteter(ar),
    fetchForfallnaIkPoster(ar),
    supabase
      .from("mal_uppgift")
      .select("id, text, deadline, mal_id, verksamhetsmal!inner(titel, ar)")
      .eq("verksamhetsmal.ar", ar)
      .eq("ansvarig_user_id", userId)
      .eq("klar", false),
    supabase
      .from("aktivitet")
      .select("id, titel, deadline, mal_id, verksamhetsmal!inner(titel, ar)")
      .eq("verksamhetsmal.ar", ar)
      .eq("ansvarig_user_id", userId)
      .neq("status", "klar"),
  ]);
  if (malRes.error) throw malRes.error;
  if (uppgifter.error) throw uppgifter.error;
  if (aktiviteter.error) throw aktiviteter.error;

  const ut: AutoKort[] = [];

  // Att göra-punkter och aktiviteter där jag står som ansvarig.
  for (const u of (uppgifter.data ?? []) as unknown as {
    id: string; text: string; deadline: string | null; mal_id: string; verksamhetsmal: { titel: string };
  }[]) {
    ut.push({
      auto_nyckel: `uppgift:${u.id}`,
      titel: u.text,
      beskrivning: `Att göra i målet "${u.verksamhetsmal?.titel ?? ""}".`,
      deadline: u.deadline,
      lank_typ: "mal",
      lank_id: u.mal_id,
    });
  }

  // Aktiviteter som redan ligger på teamets gemensamma board (tilldelade mig)
  // visas via "tilldelade kort" — skapa inte ett dubblettkort här.
  const aktIds = (aktiviteter.data ?? []).map((a) => a.id as string);
  const iTeam = new Set<string>();
  if (aktIds.length > 0) {
    const { data: teamKort } = await supabase
      .from("do_kort")
      .select("auto_nyckel")
      .in("auto_nyckel", aktIds.map((id) => `team_aktivitet:${id}`));
    for (const k of teamKort ?? []) iTeam.add(String(k.auto_nyckel).split(":")[1]);
  }

  for (const a of (aktiviteter.data ?? []) as unknown as {
    id: string; titel: string; deadline: string | null; mal_id: string; verksamhetsmal: { titel: string };
  }[]) {
    if (iTeam.has(a.id)) continue;
    ut.push({
      auto_nyckel: `aktivitet_ansvarig:${a.id}`,
      titel: `Aktivitet: ${a.titel}`,
      beskrivning: `Du är ansvarig. Tillhör målet "${a.verksamhetsmal?.titel ?? ""}".`,
      deadline: a.deadline,
      lank_typ: "mal",
      lank_id: a.mal_id,
    });
  }

  for (const m of malRes.data ?? []) {
    if (m.skapad_av !== userId && !inomScope(m.enhet_id as string)) continue;
    if (m.status === "avvisad") {
      ut.push({
        auto_nyckel: `mal_avvisad:${m.id}`,
        titel: `Komplettera målet: ${m.titel}`,
        beskrivning: (m.avvisad_kommentar as string | null) ?? "Målgranskarna har skickat tillbaka målet.",
        deadline: null,
        lank_typ: "mal",
        lank_id: m.id as string,
      });
    } else if (m.skapad_av === userId) {
      ut.push({
        auto_nyckel: `mal_utkast:${m.id}`,
        titel: `Skicka in utkastet: ${m.titel}`,
        beskrivning: "Målet ligger kvar som utkast och är inte inskickat för granskning.",
        deadline: null,
        lank_typ: "mal",
        lank_id: m.id as string,
      });
    }
  }

  for (const a of forsenade) {
    if (!inomScope(a.enhet_id)) continue;
    ut.push({
      auto_nyckel: `aktivitet_forsenad:${a.id}`,
      titel: `Försenad aktivitet: ${a.titel}`,
      beskrivning: `Tillhör målet "${a.mal_titel}".`,
      deadline: a.deadline,
      lank_typ: "mal",
      lank_id: a.mal_id,
    });
  }

  for (const p of ikPoster) {
    if (!inomScope(p.enhet_id)) continue;
    ut.push({
      auto_nyckel: `ik_${p.typ}:${p.id}`,
      titel: `${p.typ === "atgard" ? "Förfallen åtgärd" : "Förfallet kontrollmoment"}: ${p.namn}`,
      beskrivning: "Internkontroll — deadline har passerat.",
      deadline: p.deadline,
      lank_typ: p.typ === "atgard" ? "atgard" : "kontrollmoment",
      lank_id: p.id,
    });
  }

  return ut;
}

/**
 * Synkar autokorten mot boarden: nya läggs i första kolumnen, kort vars
 * underliggande uppgift är löst tas bort (om användaren inte redan bockat av dem).
 */
export async function synkaAutoKort(
  userId: string,
  kolumner: DoKolumn[],
  befintliga: DoKort[],
  enhetIds: Set<string>,
): Promise<boolean> {
  if (kolumner.length === 0) return false;
  const forsta = kolumner[0];
  const klarKolumn = kolumner.find((k) => k.ar_klar);

  const auto = await byggAutoKort(userId, enhetIds);
  const aktuella = new Map(auto.map((a) => [a.auto_nyckel, a]));
  const fanns = new Map(
    befintliga.filter((k) => k.auto_nyckel).map((k) => [k.auto_nyckel as string, k]),
  );

  const nya = auto.filter((a) => !fanns.has(a.auto_nyckel));
  // Autokort vars uppgift är löst städas bort, utom de som ligger i klar-kolumnen
  // (där behåller vi dem tills användaren rensar, så man ser vad man gjort).
  const gamla = befintliga.filter(
    (k) =>
      k.auto_nyckel &&
      !aktuella.has(k.auto_nyckel) &&
      k.kolumn_id !== klarKolumn?.id &&
      !k.klar_at,
  );

  let andrat = false;

  if (nya.length > 0) {
    const start = Math.max(0, ...befintliga.map((k) => k.sortering), 0) + 1;
    const { error } = await supabase.from("do_kort").insert(
      nya.map((a, i) => ({
        user_id: userId,
        kolumn_id: forsta.id,
        titel: a.titel,
        beskrivning: a.beskrivning,
        deadline: a.deadline,
        sortering: start + i,
        kalla: "auto",
        auto_nyckel: a.auto_nyckel,
        lank_typ: a.lank_typ,
        lank_id: a.lank_id,
      })),
    );
    if (error) throw error;
    andrat = true;
  }

  if (gamla.length > 0) {
    const { error } = await supabase
      .from("do_kort")
      .delete()
      .in("id", gamla.map((k) => k.id));
    if (error) throw error;
    andrat = true;
  }

  return andrat;
}

/* ── Hjälpare ───────────────────────────────────────────────────────────── */

export type DeadlineTon = "forsenad" | "idag" | "snart" | "senare" | null;

export function deadlineTon(deadline: string | null): DeadlineTon {
  if (!deadline) return null;
  const idag = new Date();
  idag.setHours(0, 0, 0, 0);
  const d = new Date(`${deadline}T00:00:00`);
  const diff = Math.round((d.getTime() - idag.getTime()) / 86400000);
  if (diff < 0) return "forsenad";
  if (diff === 0) return "idag";
  if (diff <= 7) return "snart";
  return "senare";
}

export function lankFor(typ: LankTyp, id: string | null): string | null {
  if (!id) return null;
  switch (typ) {
    case "mal":
      return `/mal/${id}`;
    case "risk":
      return `/intern-kontroll/risk/${id}`;
    case "atgard":
    case "kontrollmoment":
      return "/intern-kontroll/foljupp";
    default:
      return null;
  }
}

/* ── Tilldelade kort (från delade enhetsboards) ─────────────────────────── */

export type TilldelatKort = DoKort & {
  board_namn: string;
  kolumn_namn: string;
  board_kolumner: { id: string; namn: string; ar_klar: boolean }[];
};

/**
 * Kort på delade enhetsboards som är tilldelade användaren.
 * Visas i den personliga do-boarden så att man ser vad chefen förväntar sig.
 */
export async function fetchTilldeladeKort(userId: string): Promise<TilldelatKort[]> {
  const { data, error } = await supabase
    .from("do_kort")
    .select(
      "id, kolumn_id, titel, beskrivning, deadline, sortering, prioritet, kalla, auto_nyckel, lank_typ, lank_id, klar_at, tilldelad_user_id, do_kolumn!inner(namn, ar_klar, board_id, do_board!inner(namn, enhet_id))",
    )
    .eq("tilldelad_user_id", userId)
    .is("klar_at", null)
    .order("prioritet");
  if (error) throw error;

  const rader = ((data ?? []) as unknown as (DoKort & {
    do_kolumn: { namn: string; ar_klar: boolean; board_id: string; do_board: { namn: string; enhet_id: string | null } };
  })[]).filter((r) => r.do_kolumn?.do_board?.enhet_id && !r.do_kolumn.ar_klar);

  const boardIds = [...new Set(rader.map((r) => r.do_kolumn.board_id))];
  const kolPerBoard = new Map<string, { id: string; namn: string; ar_klar: boolean }[]>();
  if (boardIds.length > 0) {
    const { data: kol } = await supabase
      .from("do_kolumn")
      .select("id, namn, ar_klar, board_id, sortering")
      .in("board_id", boardIds)
      .order("sortering");
    for (const c of kol ?? []) {
      const l = kolPerBoard.get(c.board_id as string) ?? [];
      l.push({ id: c.id, namn: c.namn, ar_klar: c.ar_klar });
      kolPerBoard.set(c.board_id as string, l);
    }
  }

  return rader.map(({ do_kolumn, ...kort }) => ({
    ...(kort as DoKort),
    board_namn: do_kolumn.do_board.namn,
    kolumn_namn: do_kolumn.namn,
    board_kolumner: kolPerBoard.get(do_kolumn.board_id) ?? [],
  }));
}
