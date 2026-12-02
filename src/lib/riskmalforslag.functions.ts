import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { rikTextTillPlain } from "./rik-text";
import { RiskmalforslagInput } from "./riskmalforslag";
import { RISK_UNDERLAG_TEXT, riskTillrackligtBeskriven } from "./riskunderlag";


export const foreslaRiskmal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((v: unknown) => RiskmalforslagInput.parse(v))
  .handler(async ({ data, context }) => {
    const { data: ok } = await context.supabase.rpc("kan_internkontroll", { _user_id: context.userId, _enhet_id: data.enhetId });
    if (!ok) throw new Error("Du behöver behörighet för internkontroll på enheten för att få förslag.");
    if (!riskTillrackligtBeskriven(data)) throw new Error(RISK_UNDERLAG_TEXT);
    const { data: mal, error } = await context.supabase
      .from("verksamhetsmal").select("id, titel, beskrivning").eq("enhet_id", data.enhetId).eq("ar", data.ar);
    if (error) throw new Error("Enhetens mål kunde inte hämtas.");
    if (!mal?.length) return { forslag: [], kommentar: "Enheten har inga verksamhetsmål för året." };
    const { taFramRiskmalforslag } = await import("./riskmalforslag.server");
    return taFramRiskmalforslag(
      data,
      mal.map((m) => ({ id: m.id, titel: m.titel, beskrivning: m.beskrivning ? rikTextTillPlain(m.beskrivning).slice(0, 1500) : null })),
      getRequest(),
    );
  });
