import { supabase } from "@/integrations/supabase/client";

/* Data för startsidans "Att göra nu" — förseningar i aktiviteter och internkontroll. */

export type ForsenadAktivitet = {
  id: string;
  titel: string;
  deadline: string | null;
  mal_id: string;
  mal_titel: string;
  enhet_id: string;
};

export type ForfallenIkPost = {
  id: string;
  namn: string;
  deadline: string | null;
  enhet_id: string;
  typ: "atgard" | "kontrollmoment";
  ansvarig: string | null;
};

export type KommandeKontroll = {
  id: string;
  namn: string;
  deadline: string | null;
  enhet_id: string;
  ansvarig: string | null;
};

export type ObehandladAvvikelse = {
  id: string;
  kontrollmoment_id: string;
  kontroll_namn: string;
  datum: string;
  beskrivning: string | null;
  enhet_id: string;
  ansvarig: string | null;
};

function idag(): string {
  return new Date().toISOString().slice(0, 10);
}

function sistaDagenIAr(): string {
  return `${new Date().getFullYear()}-12-31`;
}


export async function fetchForsenadeAktiviteter(ar?: number): Promise<ForsenadAktivitet[]> {
  let q = supabase
    .from("aktivitet")
    .select("id, titel, deadline, mal_id, verksamhetsmal!inner(id, titel, enhet_id, ar)")
    .in("status", ["ej_pabörjad", "pagaende"])
    .lt("deadline", idag());
  if (ar) q = q.eq("verksamhetsmal.ar", ar);
  const { data, error } = await q.order("deadline");
  if (error) throw error;
  return (data ?? []).map((r) => {
    const m = (r as unknown as { verksamhetsmal: { id: string; titel: string; enhet_id: string } })
      .verksamhetsmal;
    return {
      id: r.id as string,
      titel: r.titel as string,
      deadline: (r.deadline as string | null) ?? null,
      mal_id: r.mal_id as string,
      mal_titel: m?.titel ?? "",
      enhet_id: m?.enhet_id ?? "",
    };
  });
}

export async function fetchForfallnaIkPoster(ar?: number): Promise<ForfallenIkPost[]> {
  let aq = supabase
    .from("risk_atgard")
    .select("id, namn, deadline, ansvarig, risk!inner(id, internkontrollplan!inner(enhet_id, ar))")
    .in("status", ["planerad", "pagaende"])
    .lt("deadline", idag());
  let kq = supabase
    .from("kontrollmoment")
    .select("id, namn, nasta_deadline, ansvarig, risk!inner(id, internkontrollplan!inner(enhet_id, ar))")
    .eq("status", "aktiv")
    .lte("nasta_deadline", idag());
  if (ar) {
    aq = aq.eq("risk.internkontrollplan.ar", ar);
    kq = kq.eq("risk.internkontrollplan.ar", ar);
  }
  const [atg, km] = await Promise.all([aq.order("deadline"), kq.order("nasta_deadline")]);
  if (atg.error) throw atg.error;
  if (km.error) throw km.error;

  const enhetAv = (row: unknown): string =>
    ((row as { risk?: { internkontrollplan?: { enhet_id?: string } } }).risk?.internkontrollplan
      ?.enhet_id ?? "");

  const a: ForfallenIkPost[] = (atg.data ?? []).map((r) => ({
    id: r.id as string,
    namn: r.namn as string,
    deadline: (r.deadline as string | null) ?? null,
    enhet_id: enhetAv(r),
    ansvarig: (r.ansvarig as string | null) ?? null,
    typ: "atgard" as const,
  }));
  const k: ForfallenIkPost[] = (km.data ?? []).map((r) => ({
    id: r.id as string,
    namn: r.namn as string,
    deadline: (r.nasta_deadline as string | null) ?? null,
    enhet_id: enhetAv(r),
    ansvarig: (r.ansvarig as string | null) ?? null,
    typ: "kontrollmoment" as const,
  }));
  return [...a, ...k];
}

/* Aktiva kontroller som återstår under innevarande år (ännu inte förfallna). */
export async function fetchKommandeKontroller(ar?: number): Promise<KommandeKontroll[]> {
  let q = supabase
    .from("kontrollmoment")
    .select("id, namn, nasta_deadline, ansvarig, risk!inner(id, internkontrollplan!inner(enhet_id, ar))")
    .eq("status", "aktiv")
    .gt("nasta_deadline", idag())
    .lte("nasta_deadline", ar ? `${ar}-12-31` : sistaDagenIAr());
  if (ar) q = q.eq("risk.internkontrollplan.ar", ar);
  const { data, error } = await q.order("nasta_deadline");
  if (error) throw error;
  return (data ?? []).map((r) => ({
    id: r.id as string,
    namn: r.namn as string,
    deadline: (r.nasta_deadline as string | null) ?? null,
    enhet_id:
      (r as unknown as { risk?: { internkontrollplan?: { enhet_id?: string } } }).risk
        ?.internkontrollplan?.enhet_id ?? "",
    ansvarig: (r.ansvarig as string | null) ?? null,
  }));
}

/* Avvikelser i genomförda kontroller som saknar kopplad åtgärd. */
export async function fetchAvvikelserUtanAtgard(ar?: number): Promise<ObehandladAvvikelse[]> {
  let q = supabase
    .from("kontrollutforande")
    .select(
      "id, kontrollmoment_id, utford_datum, avvikelsebeskrivning, kontrollmoment!inner(namn, ansvarig, risk!inner(internkontrollplan!inner(enhet_id, ar)))",
    )
    .eq("avvikelse", true);
  if (ar) q = q.eq("kontrollmoment.risk.internkontrollplan.ar", ar);
  const { data, error } = await q.order("utford_datum", { ascending: false }).limit(50);
  if (error) throw error;
  const rader = data ?? [];
  if (rader.length === 0) return [];

  const { data: atg, error: atgErr } = await supabase
    .from("risk_atgard")
    .select("utforande_id")
    .in(
      "utforande_id",
      rader.map((r) => r.id as string),
    );
  if (atgErr) throw atgErr;
  const hanterade = new Set((atg ?? []).map((a) => a.utforande_id as string));

  return rader
    .filter((r) => !hanterade.has(r.id as string))
    .map((r) => {
      const km = (
        r as unknown as {
          kontrollmoment?: {
            namn?: string;
            ansvarig?: string | null;
            risk?: { internkontrollplan?: { enhet_id?: string } };
          };
        }
      ).kontrollmoment;
      return {
        id: r.id as string,
        kontrollmoment_id: r.kontrollmoment_id as string,
        kontroll_namn: km?.namn ?? "Kontroll",
        datum: r.utford_datum as string,
        beskrivning: (r.avvikelsebeskrivning as string | null) ?? null,
        enhet_id: km?.risk?.internkontrollplan?.enhet_id ?? "",
        ansvarig: km?.ansvarig ?? null,
      };
    });
}
