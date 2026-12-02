import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { skickaMejl } from "./graph-mail.server";
import { notisMejl } from "./notis-regler";

export async function levereraNotisMejl(db: SupabaseClient<Database>, send: typeof skickaMejl = skickaMejl) {
  const { data: rader, error } = await db.rpc("notis_mejl_claim");
  if (error) throw new Error("Mejlkön kunde inte läsas.");
  let skickade = 0;
  for (const rad of rader ?? []) {
    let ok = false;
    let fel = "microsoft_otillgangligt";
    try {
      const { data: profil, error: profilFel } = await db.from("profiles").select("epost").eq("id", rad.user_id).maybeSingle();
      if (profilFel || !profil?.epost) {
        fel = "mottagare_saknar_epost";
      } else {
        await send({ till: [profil.epost], ...notisMejl(rad) });
        ok = true;
        skickade++;
      }
    } catch {
      // Never store provider errors, credentials or mail addresses in delivery diagnostics.
    }
    const { error: sparaFel } = await db.rpc("notis_mejl_klar", { _id: rad.id, _ok: ok, _fel: ok ? undefined : fel });
    if (sparaFel) throw new Error("Leveransstatus kunde inte sparas.");
  }
  await db.rpc("notis_mejl_retry_schema");
  return { behandlade: rader?.length ?? 0, skickade };
}