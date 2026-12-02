import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { KontrollforslagInput } from "./kontrollforslag";
import { RISK_UNDERLAG_TEXT, riskTillrackligtBeskriven } from "./riskunderlag";


export const foreslaKontrollmoment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((v: unknown) => KontrollforslagInput.parse(v))
  .handler(async ({ data, context }) => {
    const { data: ok } = await context.supabase.rpc("kan_internkontroll", { _user_id: context.userId, _enhet_id: data.enhetId });
    if (!ok) throw new Error("Du behöver behörighet för internkontroll på enheten för att få förslag.");
    if (!riskTillrackligtBeskriven(data)) throw new Error(RISK_UNDERLAG_TEXT);
    const { taFramKontrollforslag } = await import("./kontrollforslag.server");
    return taFramKontrollforslag(data, getRequest());
  });
