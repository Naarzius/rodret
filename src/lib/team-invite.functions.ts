import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const Input = z.object({
  epost: z.string().email(),
  namn: z.string().min(1).max(200),
  enhet_id: z.string().uuid(),
  roll: z.enum(["enhetschef", "vice_chef", "medarbetare", "lasare"]).default("medarbetare"),
  kan_redigera_mal: z.boolean().default(false),
});

/**
 * Bjuder in en person till verktyget och ger direkt behörighet på enheten.
 * Får utföras av admin eller enhetschef på enheten.
 */
export const bjudInTeammedlem = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => Input.parse(d))
  .handler(async ({ data, context }) => {
    const { data: admin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!admin) {
      if (data.roll === "enhetschef" || data.roll === "vice_chef") {
        throw new Error("Bara administratör kan ge chefsbehörighet.");
      }
      const { data: chef } = await context.supabase.rpc("ar_enhetschef", {
        _user_id: context.userId,
        _enhet_id: data.enhet_id,
      });
      if (!chef) throw new Error("Bara enhetschef eller administratör kan bjuda in personer.");
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Finns personen redan?
    const { data: befintlig } = await supabaseAdmin
      .from("profiles")
      .select("id, namn, epost")
      .ilike("epost", data.epost)
      .maybeSingle();

    let userId = befintlig?.id ?? null;
    let inbjuden = false;

    if (!userId) {
      // Inget mejl: kontot skapas färdigt och kopplas när personen loggar in med Microsoft.
      const { data: invite, error } = await supabaseAdmin.auth.admin.createUser({
        email: data.epost,
        email_confirm: true,
        user_metadata: { namn: data.namn, full_name: data.namn },
      });
      if (error) throw new Error(error.message);
      userId = invite.user?.id ?? null;
      inbjuden = true;
      if (!userId) throw new Error("Inbjudan kunde inte skapas.");
      await supabaseAdmin
        .from("profiles")
        .upsert({ id: userId, namn: data.namn, epost: data.epost }, { onConflict: "id" });
    }

    const { data: fanns } = await supabaseAdmin
      .from("enhet_behorighet")
      .select("id")
      .eq("user_id", userId)
      .eq("enhet_id", data.enhet_id)
      .maybeSingle();

    const { medLoggContext } = await import("./handelselogg.server");
    const skrivClient = medLoggContext(context.supabase);
    if (fanns) {
      const { error } = await skrivClient
        .from("enhet_behorighet")
        .update({ roll: data.roll, kan_redigera_mal: data.kan_redigera_mal })
        .eq("id", fanns.id);
      if (error) throw new Error(error.message);
    } else {
      const { error } = await skrivClient.from("enhet_behorighet").insert({
        user_id: userId,
        enhet_id: data.enhet_id,
        roll: data.roll,
        kan_redigera_mal: data.kan_redigera_mal,
      });
      if (error) throw new Error(error.message);
    }

    return { ok: true, user_id: userId, inbjuden, namn: befintlig?.namn ?? data.namn };
  });
