import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Building2, Pencil, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { RichText, RikTextVisning } from "@/components/rik-text";
import { supabase } from "@/integrations/supabase/client";
import { riskensHantering } from "@/lib/riskhantering";
import type { Risk } from "@/lib/internkontroll";
import { toast } from "sonner";

export function RiskEnhetshantering({ risk, riskagare, kanRedigera }: { risk: Risk; riskagare: string; kanRedigera: boolean }) {
  const qc = useQueryClient();
  const [utkast, setUtkast] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function save() {
    if (utkast === null || !kanRedigera) return;
    setBusy(true);
    const { error } = await supabase.from("risk").update({ hantering_enhet: utkast.trim() || null }).eq("id", risk.id).select("id").single();
    setBusy(false);
    if (error) return toast.error("Enhetens riskhantering kunde inte sparas. Försök igen.");
    await qc.invalidateQueries({ queryKey: ["ik-risk", risk.id] });
    setUtkast(null);
    toast.success("Enhetens riskhantering sparades");
  }
  return <section aria-labelledby="risk-hantering-rubrik" className="space-y-6 py-6 sm:py-8">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 id="risk-hantering-rubrik" className="flex items-center gap-2 text-lg font-bold"><Building2 className="h-5 w-5 shrink-0 text-brand-teal" />Enhetens riskhantering</h2>
      {kanRedigera && utkast === null && <Button variant="outline" className="min-h-11" onClick={() => setUtkast(risk.hantering_enhet ?? "")}><Pencil className="mr-1 h-4 w-4" />Ändra hantering</Button>}
    </div>
    <div className="grid gap-6 sm:grid-cols-2 sm:gap-8">
      <div className="space-y-3">
        <dl><dt className="text-sm text-muted-foreground">Riskägare</dt><dd className="mt-1 break-words text-base font-semibold">{riskagare}</dd></dl>
        <p className="max-w-prose text-sm leading-relaxed text-muted-foreground">Riskägaren håller risken under uppsikt och ser till att den hanteras, även om den inte tas med i internkontrollplanen. Kontrollansvarig ansvarar för sitt kontrollmoment.</p>
      </div>
      <div className="space-y-3 border-t border-border pt-5 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-8">
        <dl><dt className="text-sm text-muted-foreground">Beslut om internkontrollplanen</dt><dd className="mt-1 break-words text-base font-semibold text-brand-teal">{riskensHantering(risk.ikp_status)}</dd></dl>
        {risk.ikp_beslutsdatum && <p className="text-sm leading-relaxed text-muted-foreground">Beslut {new Date(risk.ikp_beslutsdatum).toLocaleDateString("sv-SE")} av {risk.ikp_beslutskalla === "ledningsgruppen" ? "ledningsgruppen" : "internkontrollansvarig"}{risk.ikp_kommentar ? `: ${risk.ikp_kommentar}` : ""}</p>}
      </div>
    </div>
    <div className="space-y-3 border-t border-border pt-5">
      <h3 className="text-sm font-semibold">Så hanterar enheten risken</h3>
      {utkast === null ? <RikTextVisning text={risk.hantering_enhet || "Ingen beskrivning av enhetens hantering ännu."} className={`max-w-prose break-words text-base leading-relaxed ${risk.hantering_enhet ? "text-foreground" : "text-muted-foreground"}`} /> : <div className="space-y-3"><RichText rows={4} value={utkast} onChange={(e) => setUtkast(e.target.value)} placeholder="Hur håller ni risken under uppsikt? Vilka rutiner eller åtgärder minskar den, och när stämmer ni av läget?" /><div className="flex flex-wrap gap-2"><Button disabled={busy} onClick={save}><Save className="mr-1 h-4 w-4" />{busy ? "Sparar…" : "Spara hantering"}</Button><Button disabled={busy} variant="ghost" onClick={() => setUtkast(null)}>Avbryt</Button></div></div>}
    </div>
  </section>;
}