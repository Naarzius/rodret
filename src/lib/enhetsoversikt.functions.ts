import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

export const taFramEnhetsoversikt = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((value: unknown) => z.object({ enhetId: z.string().uuid(), ar: z.number().int() }).parse(value))
  .handler(async ({ data, context }) => {
    const { data: granskare, error } = await context.supabase.rpc("is_granskare", { _user_id: context.userId });
    if (error || !granskare) throw new Error("Endast målgranskare kan ta fram enhetsöverblicken.");
    const { skapaEnhetsoversikt } = await import("./enhetsoversikt.server");
    return skapaEnhetsoversikt(context.supabase, data.enhetId, data.ar, getRequest());
  });