import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

export const lasMinaNotisval = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.from("notis_personligt_val").select("mejlval").eq("user_id", context.userId).maybeSingle();
    if (error) throw new Error("Dina mejlval kunde inte läsas.");
    return { mejlval: data?.mejlval ?? "standard" };
  });

export const sparaMinaNotisval = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ mejlval: z.enum(["standard", "direkt", "daglig", "rodret"]) }).parse(input))
  .handler(async ({ context, data }) => {
    const { error } = await context.supabase.from("notis_personligt_val").upsert({ user_id: context.userId, mejlval: data.mejlval });
    if (error) throw new Error("Ditt mejlval kunde inte sparas.");
    return data;
  });