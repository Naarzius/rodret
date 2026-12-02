import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const Input = z.object({ sessionId: z.string().uuid() });

export type OverforResultat = { antal: number; malIds: string[] };

/**
 * Överför de beslutade förslagen i en målverkstad till verksamhetsmål.
 *
 * Allt körs i en enda databasfunktion, alltså i en enda transaktion:
 * går något fel rullas hela överföringen tillbaka och inget halvfärdigt
 * lämnas kvar. Funktionen är idempotent — förslag som redan har ett
 * överfört mål hoppas över, så en andra körning skapar inga dubbletter.
 */
export const overforMalverkstad = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => Input.parse(d))
  .handler(async ({ data, context }): Promise<OverforResultat> => {
    const { supabase } = context;
    const { data: res, error } = await supabase.rpc("overfor_planeringssession", {
      _session_id: data.sessionId,
    });
    if (error) throw new Error(error.message);
    const parsed = z
      .object({ antal: z.number(), mal_ids: z.array(z.string()) })
      .safeParse(res);
    if (!parsed.success) throw new Error("Överföringen gav ett oväntat svar");
    return { antal: parsed.data.antal, malIds: parsed.data.mal_ids };
  });
