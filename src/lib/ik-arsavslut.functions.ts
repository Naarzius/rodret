import { aiFelmeddelande } from "@/lib/ai-fel";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const Input = z.object({ ar: z.number().int() });

const SYSTEM = `Du är internkontrollansvarig på Exempelbolaget (Organisationen) och skriver
årets samlade analys av internkontrollarbetet till bolagsledning och styrelse.

Skrivsätt:
- Svenska, professionellt, konkret. Ren löptext med tydliga rubriker i vanlig text.
- Struktur: (1) Samlad bedömning, (2) Det här fungerade, (3) Det här brast,
  (4) Riskbilden inför nästa år, (5) Rekommendationer.
- Var ärlig: peka ut kontroller som inte genomförts, avvikelser utan åtgärd och
  kontroller som inte tillfört något värde.
- Bygg ENBART på underlaget. Hitta inte på siffror. Om något saknas – säg det.
- Ingen metatext som "här är min analys". Inga punktlistor med emoji.`;

type Rad = {
  enhet: string;
  risk: string;
  riskomrade: string;
  varde: number | null;
  km: string;
  frekvens: string;
  utforanden: { period: string; bedomning: string | null; avvikelse: boolean; text: string | null }[];
};

export const aiAnalyseraIkAr = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => Input.parse(d))
  .handler(async ({ data, context }) => {
    const apiKey = process.env.AI_API_KEY;
    if (!apiKey) throw new Error("AI_API_KEY saknas");
    const { supabase } = context;
    const ar = data.ar;

    const { data: planer } = await supabase
      .from("internkontrollplan")
      .select("id, enhet_id")
      .eq("ar", ar);
    if (!planer || planer.length === 0)
      throw new Error(`Det finns ingen internkontrollplan för ${ar} att analysera.`);

    const { data: enheter } = await supabase.from("organisationsenhet").select("id, namn");
    const enhetNamn = new Map((enheter ?? []).map((e) => [e.id, e.namn]));
    const planEnhet = new Map(planer.map((p) => [p.id, enhetNamn.get(p.enhet_id) ?? "Okänd enhet"]));

    const { data: risker } = await supabase
      .from("risk")
      .select("id, plan_id, titel, riskomrade, sannolikhet, konsekvens")
      .in("plan_id", planer.map((p) => p.id));
    const riskLista = risker ?? [];
    if (riskLista.length === 0) throw new Error(`Inga risker registrerade för ${ar}.`);

    const { data: km } = await supabase
      .from("kontrollmoment")
      .select("id, risk_id, namn, frekvens, status")
      .in("risk_id", riskLista.map((r) => r.id));
    const kmLista = km ?? [];

    const { data: utf } = kmLista.length
      ? await supabase
          .from("kontrollutforande")
          .select("kontrollmoment_id, period, utford_datum, bedomning, avvikelse, avvikelsebeskrivning, kommentar")
          .in("kontrollmoment_id", kmLista.map((k) => k.id))
      : { data: [] };

    const { data: atg } = await supabase
      .from("risk_atgard")
      .select("id, risk_id, namn, status, deadline, ursprung")
      .in("risk_id", riskLista.map((r) => r.id));
    const atgLista = atg ?? [];

    const riskById = new Map(riskLista.map((r) => [r.id, r]));
    const utfByKm = new Map<string, typeof utf>();
    for (const u of utf ?? []) {
      const arr = utfByKm.get(u.kontrollmoment_id) ?? [];
      arr!.push(u);
      utfByKm.set(u.kontrollmoment_id, arr);
    }

    const rader: Rad[] = [];
    for (const k of kmLista) {
      const r = riskById.get(k.risk_id);
      if (!r) continue;
      const u = (utfByKm.get(k.id) ?? []).filter((x) =>
        String(x.period ?? x.utford_datum).startsWith(String(ar)),
      );
      rader.push({
        enhet: planEnhet.get(r.plan_id) ?? "Okänd enhet",
        risk: r.titel,
        riskomrade: r.riskomrade?.trim() || "Övrigt",
        varde: r.sannolikhet && r.konsekvens ? r.sannolikhet * r.konsekvens : null,
        km: k.namn,
        frekvens: k.frekvens,
        utforanden: u.map((x) => ({
          period: String(x.period ?? x.utford_datum),
          bedomning: x.bedomning,
          avvikelse: !!x.avvikelse,
          text: x.avvikelsebeskrivning ?? x.kommentar,
        })),
      });
    }

    const genomforda = rader.filter((r) => r.utforanden.length > 0).length;
    const utanKontroll = rader.filter((r) => r.utforanden.length === 0);
    const avvikelser = rader.flatMap((r) =>
      r.utforanden.filter((u) => u.avvikelse || u.bedomning === "avvikelse").map((u) => ({ r, u })),
    );
    const oppnaAtgarder = atgLista.filter((a) => a.status !== "klar" && a.status !== "avbruten");

    const rows: string[] = [];
    rows.push(`År: ${ar}`);
    rows.push(
      `Omfattning: ${planer.length} internkontrollplaner, ${riskLista.length} risker, ${kmLista.length} kontrollmoment.`,
    );
    rows.push(
      `${genomforda} av ${kmLista.length} kontrollmoment har minst ett dokumenterat genomförande. ${avvikelser.length} avvikelser. ${oppnaAtgarder.length} öppna åtgärder.`,
    );
    rows.push("");
    rows.push("=== Kontrollmoment ===");
    for (const r of rader) {
      rows.push(
        `• ${r.enhet} | ${r.riskomrade} | risk: ${r.risk}${r.varde ? ` (riskvärde ${r.varde})` : ""} | kontroll: ${r.km} (${r.frekvens}) | genomföranden: ${r.utforanden.length || "inga"}`,
      );
      for (const u of r.utforanden) {
        rows.push(
          `    – ${u.period}: ${u.bedomning ?? "ingen bedömning"}${u.avvikelse ? " (AVVIKELSE)" : ""}${u.text ? ` – ${u.text.slice(0, 300)}` : ""}`,
        );
      }
    }
    if (utanKontroll.length > 0) {
      rows.push("");
      rows.push("=== Kontroller helt utan dokumenterat genomförande ===");
      for (const r of utanKontroll) rows.push(`• ${r.enhet}: ${r.km} (risk: ${r.risk})`);
    }
    rows.push("");
    rows.push("=== Åtgärder ===");
    for (const a of atgLista) {
      const r = riskById.get(a.risk_id);
      rows.push(
        `• [${a.status}] ${a.namn} (${a.ursprung}${a.deadline ? `, senast ${a.deadline}` : ""}) – risk: ${r?.titel ?? "?"}`,
      );
    }

    const res = await fetch("https://example.invalid/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Lovable-API-Key": apiKey },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: SYSTEM },
          { role: "user", content: `Underlag för internkontrollåret ${ar}:\n\n${rows.join("\n")}` },
        ],
      }),
    });

    if (!res.ok) {
      const t = await res.text();
      if (res.status === 429) throw new Error("Rodret är hårt belastad just nu — försök igen om en stund.");
      if (res.status === 402) throw new Error("AI-krediter tog slut. Fyll på i arbetsytans faktureringsinställningar.");
      throw new Error(aiFelmeddelande(res.status));
    }

    const payload = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const text = (payload.choices?.[0]?.message?.content ?? "").trim();
    if (!text) throw new Error("Rodret svarade tomt.");
    return {
      text,
      statistik: {
        kontrollmoment: kmLista.length,
        genomforda,
        avvikelser: avvikelser.length,
        oppnaAtgarder: oppnaAtgarder.length,
      },
    };
  });
