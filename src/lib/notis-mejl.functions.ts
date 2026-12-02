import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

export const notisMejlStatus = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { data: admin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  if (!admin) throw new Error("Endast administratörer.");
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const [{ data: settings }, { count: vantar }, { count: fel }, { count: skickade }] = await Promise.all([
    db.from("notis_mejl_installning").select("aktiv").eq("id", true).maybeSingle(),
    db.from("notis_mejl_ko").select("id", { count: "exact", head: true }).eq("hanterad", false).is("sammanfattning_id", null).in("status", ["vantar", "skickar"]),
    db.from("notis_mejl_ko").select("id", { count: "exact", head: true }).eq("hanterad", false).is("sammanfattning_id", null).eq("status", "fel"),
    db.from("notis_mejl_ko").select("id", { count: "exact", head: true }).eq("hanterad", false).is("sammanfattning_id", null).eq("status", "skickad"),
  ]);
  return { aktiv: settings?.aktiv ?? false, vantar: vantar ?? 0, fel: fel ?? 0, skickade: skickade ?? 0 };
});

export const aktiveraNotisMejl = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ aktiv: z.boolean() }).parse(data))
  .handler(async ({ context, data }) => {
    const { data: admin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!admin) throw new Error("Endast administratörer.");
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    // Activation must happen on the published site so no callback can target an older deployment.
    const { getRequest } = await import("@tanstack/react-start/server");
    const url = new URL(getRequest().url);
    if (data.aktiv && (!process.env["APP_ORIGIN"] || url.origin !== process.env["APP_ORIGIN"])) {
      throw new Error("Aktivera bara mejlnotiser från installationens konfigurerade APP_ORIGIN.");
    }
    if (data.aktiv) {
      const { skickaMejl } = await import("./graph-mail.server");
      const { data: profil } = await context.supabase.from("profiles").select("epost").eq("id", context.userId).single();
      if (!profil?.epost) throw new Error("Ditt konto saknar e-postadress.");
      try {
        await skickaMejl({ till: [profil.epost], amne: "Rodret: mejlnotiser aktiverade", html: '<p>Personliga mejlnotiser är aktiverade.</p><p><a href="https://example.invalid/hem">Öppna Rodret</a></p>' });
      } catch {
        await db.from("notis_mejl_installning").update({ aktiv: false }).eq("id", true);
        throw new Error("Microsoft kunde inte skicka provmejlet. Mejlnotiser är inte aktiverade.");
      }
    }
    const { error } = await db.from("notis_mejl_installning").upsert({ id: true, aktiv: data.aktiv });
    if (error) throw new Error("Inställningen kunde inte sparas.");
    await db.rpc("notis_mejl_vack");
    await db.rpc("notis_mejl_retry_schema");
    return { aktiv: data.aktiv };
  });