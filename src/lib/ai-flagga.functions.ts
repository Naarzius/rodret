import { aiFelmeddelande } from "@/lib/ai-fel";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const Input = z.object({ ar: z.number().int() });

export type FlaggResultat = {
  mal_id: string;
  titel: string;
  enhet_namn: string | null;
  niva: "info" | "varning" | "risk";
  omrade: string;
  motivering: string;
}[];

async function callGemini(system: string, user: string): Promise<string> {
  const apiKey = process.env.AI_API_KEY;
  if (!apiKey) throw new Error("AI_API_KEY saknas");
  const res = await fetch("https://example.invalid/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Lovable-API-Key": apiKey },
    body: JSON.stringify({
      model: "google/gemini-3-flash-preview",
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
      response_format: { type: "json_object" },
    }),
  });
  if (!res.ok) throw new Error(aiFelmeddelande(res.status));
  const payload = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  return payload.choices?.[0]?.message?.content ?? "";
}

export const analyseraMal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => Input.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase } = context;

    const { data: mal, error } = await supabase
      .from("verksamhetsmal")
      .select("id, titel, beskrivning, enhet_id, agare, status, ar")
      .eq("ar", data.ar);
    if (error) throw error;
    if (!mal || mal.length === 0) return { flaggor: [] as FlaggResultat };

    const { data: matt } = await supabase.from("matt").select("mal_id");
    const { data: akt } = await supabase.from("aktivitet").select("mal_id");
    const { data: enheter } = await supabase.from("organisationsenhet").select("id, namn");

    const enhetMap = new Map((enheter ?? []).map((e) => [e.id, e.namn]));
    const mattPerMal = new Map<string, number>();
    for (const m of matt ?? []) mattPerMal.set(m.mal_id, (mattPerMal.get(m.mal_id) ?? 0) + 1);
    const aktPerMal = new Map<string, number>();
    for (const a of akt ?? []) aktPerMal.set(a.mal_id, (aktPerMal.get(a.mal_id) ?? 0) + 1);

    // Regelbaserade flaggor
    const regelFlaggor: FlaggResultat = [];
    for (const m of mal) {
      const enhet_namn = enhetMap.get(m.enhet_id) ?? null;
      const rad = { mal_id: m.id, titel: m.titel, enhet_namn };
      if ((mattPerMal.get(m.id) ?? 0) === 0) {
        regelFlaggor.push({ ...rad, niva: "varning", omrade: "Saknar mätetal", motivering: "Inget nyckeltal kopplat — svårt att följa upp." });
      }
      if ((aktPerMal.get(m.id) ?? 0) === 0) {
        regelFlaggor.push({ ...rad, niva: "varning", omrade: "Saknar aktiviteter", motivering: "Inga aktiviteter definierade för att nå målet." });
      }
      if (!m.agare) {
        regelFlaggor.push({ ...rad, niva: "info", omrade: "Ingen ägare", motivering: "Ange en ansvarig person för målet." });
      }
      if (!m.beskrivning || m.beskrivning.trim().length < 20) {
        regelFlaggor.push({ ...rad, niva: "info", omrade: "Tunn beskrivning", motivering: "Formulera vad målet innebär tydligare (SMART)." });
      }
    }

    // AI-flaggor: skicka bara mål som är godkända/inskickade och har titel + beskrivning
    const kandidater = mal
      .filter((m) => m.beskrivning && m.beskrivning.trim().length >= 20 && m.status !== "utkast")
      .slice(0, 25);

    let aiFlaggor: FlaggResultat = [];
    if (kandidater.length > 0) {
      const prompt = `Här är verksamhetsmål från Exempelbolaget. Peka ut de mål som är VAGA, för breda eller inte SMART. Ignorera mål som redan är konkreta.

Mål (id, titel, beskrivning):
${kandidater.map((m) => `- ${m.id} | ${m.titel} | ${m.beskrivning}`).join("\n")}

Svara som JSON: { "flaggor": [ { "mal_id": "...", "omrade": "SMART/vagt", "motivering": "en mening" } ] }`;

      try {
        const raw = await callGemini(
          "Du är en van verksamhetsstrateg som granskar mål. Var strikt men konstruktiv.",
          prompt,
        );
        const parsed = JSON.parse(raw) as {
          flaggor?: { mal_id: string; omrade: string; motivering: string }[];
        };
        aiFlaggor = (parsed.flaggor ?? []).flatMap((f) => {
          const m = mal.find((x) => x.id === f.mal_id);
          if (!m) return [];
          return [{
            mal_id: m.id,
            titel: m.titel,
            enhet_namn: enhetMap.get(m.enhet_id) ?? null,
            niva: "risk" as const,
            omrade: f.omrade || "SMART",
            motivering: f.motivering,
          }];
        });
      } catch {
        // Tyst fallback — regelbaserade flaggor räcker
      }
    }

    return { flaggor: [...aiFlaggor, ...regelFlaggor] };
  });
