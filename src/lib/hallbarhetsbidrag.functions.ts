import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { genereraBidrag, genereraPerspektiv } from "./hallbarhetsbidrag.server";
import { rikTextTillPlain } from "./rik-text";

const Input = z.object({
  omradeId: z.string().uuid().optional(), perspektiv: z.boolean().optional(), malId: z.string().uuid().optional(), enhetId: z.string().uuid().optional(), delomradeId: z.string().uuid().nullable().optional(),
  utkast: z.object({ titel: z.string().max(2000), beskrivning: z.string().max(30000), aktiviteter: z.array(z.object({ titel: z.string().max(2000), beskrivning: z.string().max(10000) })).max(100) }).optional(),
});

export const foreslaHallbarhetsbidrag = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => Input.parse(data))
  .handler(async ({ data, context }) => {
    const sb = context.supabase;
    let utkast = data.utkast;
    if (data.malId) {
      const ratt = await sb.rpc("kan_redigera_ett_mal", { _user_id: context.userId, _mal_id: data.malId });
      if (ratt.error || !ratt.data) throw new Error("Du behöver rätt att redigera målet för att få ett förslag.");
      if (!utkast) {
        const [mal, aktiviteter] = await Promise.all([
          sb.from("verksamhetsmal").select("titel,beskrivning").eq("id", data.malId).single(),
          sb.from("aktivitet").select("titel,beskrivning").eq("mal_id", data.malId),
        ]);
        if (mal.error || !mal.data || aktiviteter.error) throw new Error("Målets underlag kunde inte läsas. Din text är oförändrad.");
        utkast = { titel: mal.data.titel, beskrivning: mal.data.beskrivning ?? "", aktiviteter: (aktiviteter.data ?? []).map((a) => ({ titel: a.titel, beskrivning: a.beskrivning ?? "" })) };
      }
    } else {
      if (!data.enhetId || !utkast) throw new Error("Välj enhet och beskriv målet först.");
      const ratt = await sb.rpc("kan_redigera_mal_i", { _user_id: context.userId, _enhet_id: data.enhetId, _delomrade_id: data.delomradeId ?? null as never });
      if (ratt.error || !ratt.data) throw new Error("Du behöver rätt att redigera mål på enheten eller delområdet.");
    }
    if (!data.perspektiv && !data.omradeId) throw new Error("Välj ett hållbarhetsområde först.");
    const omraden = await sb.from("hallbarhetsomrade").select("id,namn,beskrivning,malbild").eq("aktiv", true).order("namn");
    if (omraden.error || !omraden.data?.length) throw new Error("Hållbarhetsområdena kunde inte läsas. Ditt val är oförändrat.");
    const omrade = omraden.data.find((o) => o.id === data.omradeId);
    if (!data.perspektiv && !omrade) throw new Error("Välj ett tillgängligt hållbarhetsområde först.");
    if (!utkast) throw new Error("Beskriv målet först.");
    const ren = { titel: rikTextTillPlain(utkast.titel), beskrivning: rikTextTillPlain(utkast.beskrivning), aktiviteter: utkast.aktiviteter.map((a) => ({ titel: rikTextTillPlain(a.titel), beskrivning: rikTextTillPlain(a.beskrivning) })) };
    // Privileged storage is only for a service access circuit breaker, never goal reads/writes.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const stopp = await supabaseAdmin.from("enhetsgranskning_ai_stopp").select("meddelande").eq("nyckel", "hallbarhetsbidrag").maybeSingle();
    if (stopp.error) throw new Error("AI-stödets tillgänglighet kunde inte kontrolleras.");
    if (stopp.data) throw new Error(stopp.data.meddelande);
    const kontrolleraSvar = async (response: Response) => {
      if (response.status !== 402 && response.status !== 403) return;
      const body = await response.json().catch(() => null) as { message?: string; error?: { message?: string } } | null;
      const meddelande = body?.message ?? body?.error?.message ?? "AI-stödet är pausat tills åtkomsten har återställts. Din text är oförändrad.";
      const saved = await supabaseAdmin.from("enhetsgranskning_ai_stopp").upsert({ nyckel: "hallbarhetsbidrag", meddelande, status: response.status });
      if (saved.error) throw new Error("AI-stödet nekades åtkomst. Din text är oförändrad.");
    };
    if (data.perspektiv) return genereraPerspektiv(getRequest(), ren, omraden.data, kontrolleraSvar);
    if (!omrade) throw new Error("Välj ett hållbarhetsområde först.");
    return genereraBidrag(getRequest(), ren, omrade, kontrolleraSvar);
  });