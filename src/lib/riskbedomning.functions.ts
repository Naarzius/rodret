import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { KontrollforslagInput } from "./kontrollforslag";
import { RISK_UNDERLAG_TEXT, riskTillrackligtBeskriven } from "./riskunderlag";


export const bedomRiskMedAi = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((v: unknown) => KontrollforslagInput.parse(v))
  .handler(async ({ data, context }) => {
    const { data: ok } = await context.supabase.rpc("kan_internkontroll", { _user_id: context.userId, _enhet_id: data.enhetId });
    if (!ok) throw new Error("Du behöver behörighet för internkontroll på enheten.");
    if (!riskTillrackligtBeskriven(data)) throw new Error(RISK_UNDERLAG_TEXT);
    const { taFramRiskbedomning } = await import("./riskbedomning.server");
    return taFramRiskbedomning(data, getRequest());
  });
