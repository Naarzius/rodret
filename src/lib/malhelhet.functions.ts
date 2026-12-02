import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

export const taFramMalhelhet = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((value: unknown) => z.object({ ar: z.number().int() }).parse(value))
  .handler(async ({ data, context }) => {
    const { data: granskare, error } = await context.supabase.rpc("is_granskare", { _user_id: context.userId });
    if (error || !granskare) throw new Error("Endast målgranskare kan ta fram helhetsbilden.");
    const { skapaMalhelhet } = await import("./malhelhet.server");
    return skapaMalhelhet(context.supabase, data.ar, getRequest());
  });

export const foreslaHallbarhetskoppling = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((value: unknown) => z.object({ ar: z.number().int(), enhetId: z.string().uuid().optional() }).parse(value))
  .handler(async ({ data, context }) => {
    const { data: granskare, error } = await context.supabase.rpc("is_granskare", { _user_id: context.userId });
    if (error || !granskare) throw new Error("Endast målgranskare kan ta fram förslag.");
    const { foreslaHallbarhet } = await import("./hallbarhetsbedomning.server");
    return foreslaHallbarhet(context.supabase, data.ar, getRequest(), data.enhetId);
  });

export const foreslaMalhelhetSlutsats = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((value: unknown) => z.object({ ar: z.number().int() }).parse(value))
  .handler(async ({ data, context }) => {
    const { data: granskare, error } = await context.supabase.rpc("is_granskare", { _user_id: context.userId });
    if (error || !granskare) throw new Error("Endast målgranskare kan ta fram ett förslag på slutsats.");
    const { foreslaSlutsatsText } = await import("./malhelhet.server");
    return { slutsats: await foreslaSlutsatsText(context.supabase, data.ar, getRequest()) };
  });
