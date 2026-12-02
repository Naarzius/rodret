import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Hämtar kundenkätens resultat (Kundenkäten) från Enkätkällan för alla förvaltningsområden
 * och sparar de frågor som matchar en hållbarhets-KPI:s enkat_nyckel som tidsserie.
 * Enkätkällan läses bara, aldrig skrivs.
 */
export type KundenkatSvar =
  | { ok: true; uppdaterade: number; omraden: number; missade: string[] }
  | { ok: false; fel: string; saknarKoppling?: boolean };

export const hamtaKundenkatVarden = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<KundenkatSvar> => {
    const { korKundenkatHamtning } = await import("./kundenkat.server");
    return korKundenkatHamtning(context.supabase);
  });
