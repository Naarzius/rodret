import { aiFelmeddelande } from "@/lib/ai-fel";
import { rikTextTillPlain } from "./rik-text";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const Input = z.object({
  enhetId: z.string().uuid(),
  period: z.enum(["Budget", "T1", "T2", "T3", "Bokslut", "Helar"]),
  ar: z.number(),
  falt: z.enum(["mal", "ekonomi"]).optional(),
});

export type AiReflektionResult = { text: string; underlagKalla: "egna" | "underenheter" | "bada" };

const SYSTEM = `Du är en erfaren verksamhetsstrateg på Exempelbolaget (Organisationen).
Din uppgift är att skriva ett UTKAST till chefens övergripande sammanfattande reflektion
över hur det går för enheten under aktuell period.

Skrivsätt:
- Skriv i första person plural ("Vi", "Vår enhet").
- 4–7 meningar. Konkret, professionellt, svenska.
- Lyft blicken: koppla mål, utmaningar, ekonomi och det som sticker ut.
- Var ärlig om röda flaggor, men balanserad. Undvik plattityder.
- Skriv ren löptext utan rubriker, punktlistor eller citattecken.
- Skriv INTE "här är ett utkast" eller liknande metatext.

Om du får underlag från underliggande enheter — sammanfatta helhetsbilden för
förvaltningen/området, inte varje enhet för sig.`;

const SYSTEM_EKONOMI = `Du är en erfaren verksamhetscontroller på Exempelbolaget (Organisationen).
Din uppgift är att skriva ett UTKAST till chefens övergripande sammanfattning av EKONOMIN
för enheten under aktuell period.

Skrivsätt:
- Skriv i första person plural ("Vi", "Vår enhet").
- 4–7 meningar. Konkret, professionellt, svenska.
- Fokusera på utfall mot budget, prognos, väsentliga avvikelser med orsak och vidtagna åtgärder.
- Väv ihop underliggande enheters ekonomikommentarer till en helhetsbild — inte enhet för enhet.
- Skriv ren löptext utan rubriker, punktlistor eller citattecken, och ingen metatext.`;

export const aiFoereslaOvergripande = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => Input.parse(d))
  .handler(async ({ data, context }) => {
    const apiKey = process.env.AI_API_KEY;
    if (!apiKey) throw new Error("AI_API_KEY saknas");
    const { supabase } = context;

    // 1. Enhetens info
    const { data: enhet } = await supabase
      .from("organisationsenhet")
      .select("id, namn, chef, parent_id")
      .eq("id", data.enhetId)
      .maybeSingle();
    if (!enhet) throw new Error("Enheten hittades inte eller är inte tillgänglig.");

    // 2. Enhetens egna mål + uppfoljning
    const { data: mal } = await supabase
      .from("verksamhetsmal")
      .select("id, titel")
      .eq("enhet_id", data.enhetId);
    const malIds = (mal ?? []).map((m) => m.id);
    const uppfMap = new Map<string, { status: string | null; kommentar: string | null }>();
    if (malIds.length > 0) {
      const { data: upp } = await supabase
        .from("uppfoljning")
        .select("mal_id, status, kommentar")
        .eq("period", data.period)
        .eq("ar", data.ar)
        .in("mal_id", malIds);
      for (const u of upp ?? []) uppfMap.set(u.mal_id, { status: u.status, kommentar: u.kommentar });
    }

    // 3. Ekonomikommentar
    const { data: eko } = await supabase
      .from("ekonomikommentar")
      .select("kommentar")
      .eq("enhet_id", data.enhetId)
      .eq("period", data.period)
      .eq("ar", data.ar)
      .maybeSingle();

    // 4. Direkta underenheter (om några) — hämta deras övergripande kommentar
    const arEkonomi = data.falt === "ekonomi";

    const { data: barn } = await supabase
      .from("organisationsenhet")
      .select("id, namn, chef")
      .eq("parent_id", data.enhetId);
    const barnIds = (barn ?? []).map((b) => b.id);
    const barnUppf = new Map<string, { overgripande_kommentar: string | null }>();
    if (barnIds.length > 0) {
      const { data: bu } = await supabase
        .from("enhet_uppfoljning")
        .select("enhet_id, overgripande_kommentar, overgripande_ekonomi_kommentar")
        .eq("period", data.period)
        .eq("ar", data.ar)
        .in("enhet_id", barnIds);
      for (const r of bu ?? [])
        barnUppf.set(r.enhet_id, {
          overgripande_kommentar: arEkonomi
            ? r.overgripande_ekonomi_kommentar
            : r.overgripande_kommentar,
        });
    }

    // 4b. Underenheternas egna ekonomikommentarer (används vid ekonomisammanfattning)
    const barnEko = new Map<string, string>();
    if (arEkonomi && barnIds.length > 0) {
      const { data: be } = await supabase
        .from("ekonomikommentar")
        .select("enhet_id, kommentar")
        .eq("period", data.period)
        .eq("ar", data.ar)
        .in("enhet_id", barnIds);
      for (const r of be ?? []) if ((r.kommentar ?? "").trim()) barnEko.set(r.enhet_id, r.kommentar as string);
    }

    // Bygg underlag
    const rader: string[] = [];
    rader.push(`Enhet: ${enhet.namn}${enhet.chef ? ` (chef: ${enhet.chef})` : ""}`);
    rader.push(`Period: ${data.period} ${data.ar}`);
    rader.push("");

    let harEgna = false;
    if (!arEkonomi && (mal ?? []).length > 0) {
      harEgna = true;
      rader.push("=== Egna verksamhetsmål ===");
      for (const m of mal ?? []) {
        const u = uppfMap.get(m.id);
        const statusText =
          u?.status === "gron" ? "på rätt spår"
          : u?.status === "gul" ? "risk/avvikelse"
          : u?.status === "rod" ? "kräver åtgärd"
          : "ej rapporterat";
        rader.push(`• [${statusText}] ${m.titel}${u?.kommentar ? `\n   Kommentar: ${rikTextTillPlain(u.kommentar)}` : ""}`);
      }
    }

    if (eko?.kommentar) {
      harEgna = true;
      rader.push("");
      rader.push("=== Ekonomikommentar ===");
      rader.push(rikTextTillPlain(eko.kommentar));
    }

    let harBarn = false;
    const barnMedText = (barn ?? []).filter(
      (b) => (barnUppf.get(b.id)?.overgripande_kommentar ?? "").trim() || barnEko.get(b.id),
    );
    if (barnMedText.length > 0) {
      harBarn = true;
      rader.push("");
      rader.push(
        arEkonomi
          ? "=== Ekonomikommentarer från underliggande enheter ==="
          : "=== Sammanfattande reflektioner från underliggande enheter ===",
      );
      for (const b of barnMedText) {
        rader.push(`— ${b.namn}${b.chef ? ` (${b.chef})` : ""}:`);
        rader.push(rikTextTillPlain(barnUppf.get(b.id)?.overgripande_kommentar ?? barnEko.get(b.id) ?? ""));
        rader.push("");
      }
    }

    if (!harEgna && !harBarn) {
      throw new Error(
        arEkonomi
          ? "Det finns inget ekonomiunderlag ännu — skriv först en ekonomikommentar eller vänta in underliggande enheters kommentarer."
          : "Det finns inget underlag ännu — skriv först kommentarer på mål/ekonomi eller vänta in reflektioner från underliggande enheter.",
      );
    }

    const kalla: AiReflektionResult["underlagKalla"] = harEgna && harBarn ? "bada" : harBarn ? "underenheter" : "egna";

    const res = await fetch("https://example.invalid/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Lovable-API-Key": apiKey },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: arEkonomi ? SYSTEM_EKONOMI : SYSTEM },
          { role: "user", content: `Underlag att sammanfatta:\n\n${rader.join("\n")}` },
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
    return { text, underlagKalla: kalla } satisfies AiReflektionResult;
  });
