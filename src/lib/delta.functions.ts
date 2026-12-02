import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

/**
 * Publika funktioner för deltagarvyn. Den som skannar QR-koden behöver inget
 * konto: sessionen måste vara igång och frågan öppnad av facilitatorn för att
 * ett svar ska kunna skickas in. Svaren sparas helt anonymt.
 */

const IdInput = z.object({ sessionId: z.string().uuid() });

const SvarInput = z.object({
  sessionId: z.string().uuid(),
  typ: z.enum(["nulage", "onskat"]),
  nyckel: z.string().min(1).max(60),
  text: z.string().trim().min(1).max(2000),
});

export const hamtaDeltaSession = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => IdInput.parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: s, error } = await supabaseAdmin
      .from("planeringssession")
      .select("id, titel, status, oppna_fragor, organisationsenhet(namn)")
      .eq("id", data.sessionId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!s) return null;
    return {
      id: s.id,
      titel: s.titel,
      enhet: (s as unknown as { organisationsenhet: { namn: string } | null }).organisationsenhet?.namn ?? null,
      status: s.status,
      oppna: (Array.isArray(s.oppna_fragor) ? s.oppna_fragor : []) as string[],
    };
  });

export const skickaInspelPublikt = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => SvarInput.parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: s, error } = await supabaseAdmin
      .from("planeringssession")
      .select("id, status, oppna_fragor")
      .eq("id", data.sessionId)
      .maybeSingle();
    if (error) return { ok: false as const, fel: "Något gick fel. Försök igen." };
    if (!s) return { ok: false as const, fel: "Målverkstaden hittades inte." };
    if (s.status === "avslutad" || s.status === "overford") {
      return { ok: false as const, fel: "Målverkstaden är avslutad." };
    }
    const oppna = (Array.isArray(s.oppna_fragor) ? s.oppna_fragor : []) as string[];
    if (!oppna.includes(`${data.typ}:${data.nyckel}`)) {
      return { ok: false as const, fel: "Frågan är stängd just nu. Vänta på facilitatorn." };
    }
    const { error: insErr } = await supabaseAdmin.from("planeringsinspel").insert({
      session_id: data.sessionId,
      typ: data.typ,
      text: data.text,
      pastaende_nyckel: data.nyckel,
      user_id: null,
    });
    if (insErr) return { ok: false as const, fel: "Svaret kunde inte sparas. Försök igen." };
    return { ok: true as const };
  });
