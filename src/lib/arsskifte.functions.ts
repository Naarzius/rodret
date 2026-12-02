import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

/* ------------------------------------------------------------------ */
/* Hjälpare                                                            */
/* ------------------------------------------------------------------ */

async function kravAdmin(context: { supabase: any; userId: string }) {
  const { data, error } = await context.supabase.rpc("has_role", {
    _user_id: context.userId,
    _role: "admin",
  });
  if (error) throw new Error(`Kunde inte kontrollera behörighet: ${error.message}`);
  if (!data) throw new Error("Endast administratörer kan hantera årsskiftet.");
}

const ArInput = z.object({ ar: z.number().int() });
const ArParInput = z.object({ franAr: z.number().int(), tillAr: z.number().int() });

/* ------------------------------------------------------------------ */
/* 1. Förkontroll inför stängning                                      */
/* ------------------------------------------------------------------ */

export type Forkontroll = {
  ar: number;
  malTotalt: number;
  malUtkast: number;
  malUtanBokslutskommentar: number;
  enheterMedMal: number;
  enheterInskickadeBokslut: number;
  kontrollmomentTotalt: number;
  kontrollmomentUtanGenomforande: number;
  avvikelserUtanAtgard: number;
  oppnaAtgarder: number;
};

export const arsskifteForkontroll = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => ArInput.parse(d))
  .handler(async ({ data, context }): Promise<Forkontroll> => {
    await kravAdmin(context);
    const { supabase } = context;
    const { ar } = data;

    const { data: mal } = await supabase
      .from("verksamhetsmal")
      .select("id, status, enhet_id")
      .eq("ar", ar);
    const malLista = mal ?? [];
    const malIds = malLista.map((m: any) => m.id);

    let malMedBokslut = new Set<string>();
    if (malIds.length > 0) {
      const { data: uppf } = await supabase
        .from("uppfoljning")
        .select("mal_id")
        .eq("ar", ar)
        .eq("period", "Bokslut")
        .in("mal_id", malIds);
      malMedBokslut = new Set((uppf ?? []).map((u: any) => u.mal_id));
    }

    const { data: enhetUppf } = await supabase
      .from("enhet_uppfoljning")
      .select("enhet_id, inskickad_at")
      .eq("ar", ar)
      .eq("period", "Bokslut");

    const { data: planer } = await supabase
      .from("internkontrollplan")
      .select("id")
      .eq("ar", ar);
    const planIds = (planer ?? []).map((p: any) => p.id);

    let kmTotalt = 0;
    let kmUtan = 0;
    let avvikelserUtanAtgard = 0;
    let oppnaAtgarder = 0;

    if (planIds.length > 0) {
      const { data: risker } = await supabase
        .from("risk")
        .select("id")
        .in("plan_id", planIds);
      const riskIds = (risker ?? []).map((r: any) => r.id);

      if (riskIds.length > 0) {
        const { data: km } = await supabase
          .from("kontrollmoment")
          .select("id")
          .in("risk_id", riskIds)
          .eq("status", "aktiv");
        const kmIds = (km ?? []).map((k: any) => k.id);
        kmTotalt = kmIds.length;

        if (kmIds.length > 0) {
          const { data: utf } = await supabase
            .from("kontrollutforande")
            .select("id, kontrollmoment_id, avvikelse")
            .in("kontrollmoment_id", kmIds)
            .gte("utford_datum", `${ar}-01-01`)
            .lte("utford_datum", `${ar}-12-31`);
          const genomforda = new Set((utf ?? []).map((u: any) => u.kontrollmoment_id));
          kmUtan = kmIds.filter((id: string) => !genomforda.has(id)).length;

          const avvikelseIds = (utf ?? [])
            .filter((u: any) => u.avvikelse)
            .map((u: any) => u.id);
          if (avvikelseIds.length > 0) {
            const { data: kopplade } = await supabase
              .from("risk_atgard")
              .select("utforande_id")
              .in("utforande_id", avvikelseIds);
            const harAtgard = new Set((kopplade ?? []).map((a: any) => a.utforande_id));
            avvikelserUtanAtgard = avvikelseIds.filter((id: string) => !harAtgard.has(id)).length;
          }
        }

        const { data: atg } = await supabase
          .from("risk_atgard")
          .select("id, status")
          .in("risk_id", riskIds)
          .in("status", ["planerad", "pagaende"]);
        oppnaAtgarder = (atg ?? []).length;
      }
    }

    return {
      ar,
      malTotalt: malLista.length,
      malUtkast: malLista.filter((m: any) => m.status === "utkast").length,
      malUtanBokslutskommentar: malLista.filter((m: any) => !malMedBokslut.has(m.id)).length,
      enheterMedMal: new Set(malLista.map((m: any) => m.enhet_id)).size,
      enheterInskickadeBokslut: (enhetUppf ?? []).filter((e: any) => e.inskickad_at).length,
      kontrollmomentTotalt: kmTotalt,
      kontrollmomentUtanGenomforande: kmUtan,
      avvikelserUtanAtgard,
      oppnaAtgarder,
    };
  });

/* ------------------------------------------------------------------ */
/* 2. Öppna / stänga år                                                */
/* ------------------------------------------------------------------ */

export const oppnaVerksamhetsar = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ ar: z.number().int(), status: z.enum(["planering", "aktiv"]) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await kravAdmin(context);
    const { error } = await context.supabase
      .from("verksamhetsar")
      .upsert(
        {
          ar: data.ar,
          status: data.status,
          oppnad_at: new Date().toISOString(),
          oppnad_av: context.userId,
          stangd_at: null,
          stangd_av: null,
        },
        { onConflict: "ar" },
      );
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const stangVerksamhetsar = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => ArInput.parse(d))
  .handler(async ({ data, context }) => {
    await kravAdmin(context);
    const { error } = await context.supabase
      .from("verksamhetsar")
      .upsert(
        {
          ar: data.ar,
          status: "stangt",
          stangd_at: new Date().toISOString(),
          stangd_av: context.userId,
        },
        { onConflict: "ar" },
      );
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/* ------------------------------------------------------------------ */
/* 3. Affärsplansstruktur (målområden + affärsmål)                     */
/* ------------------------------------------------------------------ */

export const kopieraAffarsplanStruktur = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => ArParInput.parse(d))
  .handler(async ({ data, context }) => {
    await kravAdmin(context);
    const { supabase } = context;
    const { franAr, tillAr } = data;

    const { data: omraden } = await supabase
      .from("malomrade")
      .select("id, titel, beskrivning, farg, sortering")
      .eq("ar", franAr);

    const { data: befintligaOmr } = await supabase
      .from("malomrade")
      .select("titel")
      .eq("ar", tillAr);
    const finnsOmr = new Set(
      (befintligaOmr ?? []).map((o: any) => o.titel.trim().toLowerCase()),
    );

    const omradeMap = new Map<string, string>(); // gammalt id -> nytt id
    let nyaOmraden = 0;

    for (const o of omraden ?? []) {
      if (finnsOmr.has(o.titel.trim().toLowerCase())) {
        const { data: existerande } = await supabase
          .from("malomrade")
          .select("id")
          .eq("ar", tillAr)
          .eq("titel", o.titel)
          .maybeSingle();
        if (existerande) omradeMap.set(o.id, existerande.id);
        continue;
      }
      const { data: ny, error } = await supabase
        .from("malomrade")
        .insert({
          titel: o.titel,
          beskrivning: o.beskrivning,
          farg: o.farg,
          sortering: o.sortering,
          ar: tillAr,
        })
        .select("id")
        .single();
      if (!error && ny) {
        omradeMap.set(o.id, ny.id);
        nyaOmraden++;
      }
    }

    const { data: affarsmal } = await supabase
      .from("affarsplansmal")
      .select("titel, beskrivning, sortering, malomrade_id")
      .eq("ar", franAr);

    const { data: befintligaAm } = await supabase
      .from("affarsplansmal")
      .select("titel")
      .eq("ar", tillAr);
    const finnsAm = new Set(
      (befintligaAm ?? []).map((a: any) => a.titel.trim().toLowerCase()),
    );

    let nyaAffarsmal = 0;
    for (const a of affarsmal ?? []) {
      if (finnsAm.has(a.titel.trim().toLowerCase())) continue;
      const { error } = await supabase.from("affarsplansmal").insert({
        titel: a.titel,
        beskrivning: a.beskrivning,
        sortering: a.sortering,
        ar: tillAr,
        malomrade_id: a.malomrade_id ? (omradeMap.get(a.malomrade_id) ?? null) : null,
      });
      if (!error) nyaAffarsmal++;
    }

    return { nyaOmraden, nyaAffarsmal };
  });

/* ------------------------------------------------------------------ */
/* 4. Överföring av verksamhetsmål                                     */
/* ------------------------------------------------------------------ */

export type Overforingskandidat = {
  id: string;
  titel: string;
  enhet_id: string;
  status: string;
  avslutad_at: string | null;
  affarsplansmal_id: string | null;
  redanOverfort: boolean;
  antalMatt: number;
  antalAktiviteter: number;
};

export const hamtaOverforingskandidater = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => ArParInput.parse(d))
  .handler(async ({ data, context }): Promise<Overforingskandidat[]> => {
    await kravAdmin(context);
    const { supabase } = context;

    const { data: mal } = await supabase
      .from("verksamhetsmal")
      .select("id, titel, enhet_id, status, avslutad_at, affarsplansmal_id")
      .eq("ar", data.franAr)
      .order("titel");
    const lista = mal ?? [];
    const ids = lista.map((m: any) => m.id);
    if (ids.length === 0) return [];

    const { data: redan } = await supabase
      .from("verksamhetsmal")
      .select("foregaende_mal_id")
      .eq("ar", data.tillAr)
      .in("foregaende_mal_id", ids);
    const overforda = new Set((redan ?? []).map((m: any) => m.foregaende_mal_id));

    const { data: matt } = await supabase.from("matt").select("mal_id").in("mal_id", ids);
    const { data: akt } = await supabase.from("aktivitet").select("mal_id").in("mal_id", ids);

    const rakna = (rows: any[] | null, id: string) =>
      (rows ?? []).filter((r) => r.mal_id === id).length;

    return lista.map((m: any) => ({
      id: m.id,
      titel: m.titel,
      enhet_id: m.enhet_id,
      status: m.status,
      avslutad_at: m.avslutad_at,
      affarsplansmal_id: m.affarsplansmal_id ?? null,
      redanOverfort: overforda.has(m.id),
      antalMatt: rakna(matt, m.id),
      antalAktiviteter: rakna(akt, m.id),
    }));
  });

export const overforVerksamhetsmal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        franAr: z.number().int(),
        tillAr: z.number().int(),
        malIds: z.array(z.string().uuid()),
        amVal: z.record(z.string(), z.string().uuid().nullable()).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    await kravAdmin(context);
    const { supabase, userId } = context;
    const { franAr, tillAr, malIds } = data;
    if (malIds.length === 0) {
      return { overforda: 0, matt: 0, aktiviteter: 0, hoppadOver: 0 };
    }

    const { data: kallmal, error } = await supabase
      .from("verksamhetsmal")
      .select("id, titel, beskrivning, enhet_id, affarsplansmal_id, agare")
      .eq("ar", franAr)
      .in("id", malIds);
    if (error) throw new Error(error.message);

    // Matcha affärsmål till motsvarande titel i nya året
    const { data: gamlaAm } = await supabase
      .from("affarsplansmal")
      .select("id, titel")
      .eq("ar", franAr);
    const { data: nyaAm } = await supabase
      .from("affarsplansmal")
      .select("id, titel")
      .eq("ar", tillAr);
    const nyaAmPerTitel = new Map(
      (nyaAm ?? []).map((a: any) => [a.titel.trim().toLowerCase(), a.id]),
    );
    const amMap = new Map<string, string>();
    for (const a of gamlaAm ?? []) {
      const traff = nyaAmPerTitel.get(a.titel.trim().toLowerCase());
      if (traff) amMap.set(a.id, traff as string);
    }

    const { data: redan } = await supabase
      .from("verksamhetsmal")
      .select("foregaende_mal_id")
      .eq("ar", tillAr)
      .in("foregaende_mal_id", malIds);
    const redanSet = new Set((redan ?? []).map((m: any) => m.foregaende_mal_id));

    const resultat = { overforda: 0, matt: 0, aktiviteter: 0, hoppadOver: 0 };

    for (const k of kallmal ?? []) {
      if (redanSet.has(k.id)) {
        resultat.hoppadOver++;
        continue;
      }
      const { data: nytt, error: e } = await supabase
        .from("verksamhetsmal")
        .insert({
          titel: k.titel,
          beskrivning: k.beskrivning,
          enhet_id: k.enhet_id,
          affarsplansmal_id:
            data.amVal && k.id in data.amVal
              ? data.amVal[k.id]
              : k.affarsplansmal_id
                ? (amMap.get(k.affarsplansmal_id) ?? null)
                : null,
          agare: k.agare,
          ar: tillAr,
          status: "utkast",
          skapad_av: userId,
          foregaende_mal_id: k.id,
        })
        .select("id")
        .single();
      if (e || !nytt) {
        resultat.hoppadOver++;
        continue;
      }
      resultat.overforda++;

      const { data: gamlaMatt } = await supabase
        .from("matt")
        .select("namn, enhet_text, malvarde, utgangsvarde, sortering")
        .eq("mal_id", k.id);
      if (gamlaMatt && gamlaMatt.length > 0) {
        const { error: em } = await supabase
          .from("matt")
          .insert(gamlaMatt.map((m: any) => ({ ...m, mal_id: nytt.id })));
        if (!em) resultat.matt += gamlaMatt.length;
      }

      const { data: gamlaAkt } = await supabase
        .from("aktivitet")
        .select("titel, beskrivning, ansvarig")
        .eq("mal_id", k.id);
      if (gamlaAkt && gamlaAkt.length > 0) {
        const { error: ea } = await supabase.from("aktivitet").insert(
          gamlaAkt.map((a: any) => ({
            ...a,
            mal_id: nytt.id,
            status: "ej_pabörjad",
            deadline: null,
          })),
        );
        if (!ea) resultat.aktiviteter += gamlaAkt.length;
      }
    }

    return resultat;
  });

/* ------------------------------------------------------------------ */
/* 5. Internkontroll                                                   */
/* ------------------------------------------------------------------ */

export type IkKandidat = {
  planId: string;
  enhetId: string;
  plantitel: string;
  antalRisker: number;
  antalKontrollmoment: number;
  redanOverford: boolean;
};

export const hamtaIkKandidater = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => ArParInput.parse(d))
  .handler(async ({ data, context }): Promise<IkKandidat[]> => {
    await kravAdmin(context);
    const { supabase } = context;

    const { data: planer } = await supabase
      .from("internkontrollplan")
      .select("id, enhet_id, titel")
      .eq("ar", data.franAr);
    const lista = planer ?? [];
    if (lista.length === 0) return [];

    const { data: nyaPlaner } = await supabase
      .from("internkontrollplan")
      .select("enhet_id")
      .eq("ar", data.tillAr);
    const finns = new Set((nyaPlaner ?? []).map((p: any) => p.enhet_id));

    const { data: risker } = await supabase
      .from("risk")
      .select("id, plan_id")
      .in(
        "plan_id",
        lista.map((p: any) => p.id),
      );
    const riskIds = (risker ?? []).map((r: any) => r.id);
    const { data: km } =
      riskIds.length > 0
        ? await supabase.from("kontrollmoment").select("id, risk_id").in("risk_id", riskIds)
        : { data: [] as any[] };

    return lista.map((p: any) => {
      const planRisker = (risker ?? []).filter((r: any) => r.plan_id === p.id);
      const planRiskIds = new Set(planRisker.map((r: any) => r.id));
      return {
        planId: p.id,
        enhetId: p.enhet_id,
        plantitel: p.titel,
        antalRisker: planRisker.length,
        antalKontrollmoment: (km ?? []).filter((k: any) => planRiskIds.has(k.risk_id)).length,
        redanOverford: finns.has(p.enhet_id),
      };
    });
  });

export const overforInternkontroll = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        franAr: z.number().int(),
        tillAr: z.number().int(),
        planIds: z.array(z.string().uuid()),
        taMedKontrollmoment: z.boolean().default(true),
        taMedOppnaAtgarder: z.boolean().default(true),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    await kravAdmin(context);
    const { supabase, userId } = context;
    const { franAr, tillAr, planIds, taMedKontrollmoment, taMedOppnaAtgarder } = data;

    const resultat = { planer: 0, risker: 0, kontrollmoment: 0, atgarder: 0, hoppadOver: 0 };
    if (planIds.length === 0) return resultat;

    const { data: kallplaner } = await supabase
      .from("internkontrollplan")
      .select("id, enhet_id, titel, beskrivning")
      .eq("ar", franAr)
      .in("id", planIds);

    for (const p of kallplaner ?? []) {
      const { data: finns } = await supabase
        .from("internkontrollplan")
        .select("id")
        .eq("ar", tillAr)
        .eq("enhet_id", p.enhet_id)
        .maybeSingle();

      let nyPlanId: string;
      if (finns) {
        nyPlanId = finns.id;
        resultat.hoppadOver++;
      } else {
        const { data: ny, error } = await supabase
          .from("internkontrollplan")
          .insert({
            enhet_id: p.enhet_id,
            ar: tillAr,
            titel: p.titel.replace(String(franAr), String(tillAr)),
            beskrivning: p.beskrivning,
            status: "utkast",
            skapad_av: userId,
          })
          .select("id")
          .single();
        if (error || !ny) continue;
        nyPlanId = ny.id;
        resultat.planer++;
      }

      const { data: risker } = await supabase
        .from("risk")
        .select(
          "id, riskomrade, delomrade, titel, beskrivning, orsak, konsekvens_beskrivning, sannolikhet, konsekvens, agare, process_id, till_ikp, ikp_motivering",
        )
        .eq("plan_id", p.id)
        .neq("status", "avslutad");

      for (const r of risker ?? []) {
        const { data: finnsRisk } = await supabase
          .from("risk")
          .select("id")
          .eq("plan_id", nyPlanId)
          .eq("titel", r.titel)
          .maybeSingle();
        if (finnsRisk) continue;

        const { data: nyRisk, error: er } = await supabase
          .from("risk")
          .insert({
            plan_id: nyPlanId,
            riskomrade: r.riskomrade,
            delomrade: r.delomrade,
            titel: r.titel,
            beskrivning: r.beskrivning,
            orsak: r.orsak,
            konsekvens_beskrivning: r.konsekvens_beskrivning,
            sannolikhet: r.sannolikhet,
            konsekvens: r.konsekvens,
            agare: r.agare,
            process_id: r.process_id,
            till_ikp: r.till_ikp,
            ikp_status: r.till_ikp ? "i_planen" : "ej_foreslagen",
            ikp_motivering: r.ikp_motivering,
            status: "identifierad",
            skapad_av: userId,
          })
          .select("id")
          .single();
        if (er || !nyRisk) continue;
        resultat.risker++;

        if (taMedKontrollmoment) {
          const { data: km } = await supabase
            .from("kontrollmoment")
            .select(
              "id, namn, beskrivning, ansvarig, frekvens, metod, urvalsbeskrivning, kalla, kommentarsmall",
            )
            .eq("risk_id", r.id)
            .eq("status", "aktiv");
          for (const k of km ?? []) {
            const { error: ek } = await supabase.from("kontrollmoment").insert({
              risk_id: nyRisk.id,
              namn: k.namn,
              beskrivning: k.beskrivning,
              ansvarig: k.ansvarig,
              frekvens: k.frekvens,
              metod: k.metod,
              urvalsbeskrivning: k.urvalsbeskrivning,
              kalla: k.kalla,
              kommentarsmall: k.kommentarsmall,
              status: "aktiv",
              skapad_av: userId,
              nasta_deadline: null,
            });
            if (!ek) resultat.kontrollmoment++;
          }
        }

        if (taMedOppnaAtgarder) {
          const { data: atg } = await supabase
            .from("risk_atgard")
            .select("namn, beskrivning, ansvarig, deadline, ursprung, prioritet")
            .eq("risk_id", r.id)
            .in("status", ["planerad", "pagaende"]);
          for (const a of atg ?? []) {
            const { error: ea } = await supabase.from("risk_atgard").insert({
              risk_id: nyRisk.id,
              namn: a.namn,
              beskrivning: a.beskrivning,
              ansvarig: a.ansvarig,
              deadline: a.deadline,
              ursprung: a.ursprung,
              prioritet: a.prioritet,
              status: "planerad",
              skapad_av: userId,
            });
            if (!ea) resultat.atgarder++;
          }
        }
      }
    }

    return resultat;
  });

/* ------------------------------------------------------------------ */
/* 6. Deadlines                                                        */
/* ------------------------------------------------------------------ */

export const kopieraDeadlines = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => ArParInput.parse(d))
  .handler(async ({ data, context }) => {
    await kravAdmin(context);
    const { supabase, userId } = context;
    const { franAr, tillAr } = data;
    const diff = tillAr - franAr;

    const { data: gamla } = await supabase
      .from("period_deadline")
      .select("typ, deadline, etikett, beskrivning")
      .eq("ar", franAr);

    const { data: befintliga } = await supabase
      .from("period_deadline")
      .select("typ")
      .eq("ar", tillAr);
    const finns = new Set((befintliga ?? []).map((d: any) => d.typ));

    let skapade = 0;
    for (const d of gamla ?? []) {
      if (finns.has(d.typ)) continue;
      const gammalt = new Date(d.deadline);
      gammalt.setFullYear(gammalt.getFullYear() + diff);
      const { error } = await supabase.from("period_deadline").insert({
        typ: d.typ,
        ar: tillAr,
        deadline: gammalt.toISOString().slice(0, 10),
        etikett: d.etikett,
        beskrivning: d.beskrivning,
        skapad_av: userId,
      });
      if (!error) skapade++;
    }
    return { skapade, fanns: (gamla ?? []).length - skapade };
  });
