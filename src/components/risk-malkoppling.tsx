import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Link2, ChevronDown, AlertTriangle, Save, Pencil, Wand2, Loader2 } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { foreslaRiskmal } from "@/lib/riskmalforslag.functions";
import type { RiskmalforslagIndata, Riskmalforslag } from "@/lib/riskmalforslag";
import { RISK_UNDERLAG_TEXT, riskTillrackligtBeskriven } from "@/lib/riskunderlag";
import { rikTextTillPlain as plain } from "@/lib/rik-text";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { fetchVerksamhetsmal, type Verksamhetsmal } from "@/lib/data";
import { fetchMalRisker, fetchRiskMal, sparaRiskMal } from "@/lib/risk-malkoppling";
import { malForRisk, riskensHantering, valdaRiskMal } from "@/lib/riskhantering";
import { toast } from "sonner";

export function RiskMalVal({ mal, value, onChange, loading = false, error = false, risk }: {
  mal: Verksamhetsmal[]; value: string[]; onChange: (ids: string[]) => void; loading?: boolean; error?: boolean; risk?: RiskmalforslagIndata;
}) {
  const [oppen, setOppen] = useState(value.length > 0);
  const fn = useServerFn(foreslaRiskmal);
  const [forslag, setForslag] = useState<Riskmalforslag[] | null>(null);
  const [kommentar, setKommentar] = useState("");
  const [laddar, setLaddar] = useState(false);
  const foresla = async () => {
    if (!risk) return;
    setLaddar(true);
    try {
      const r = await fn({ data: { ...risk, beskrivning: plain(risk.beskrivning), orsak: plain(risk.orsak), konsekvens: plain(risk.konsekvens) } });
      setForslag(r.forslag); setKommentar(r.kommentar);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Förslagen kunde inte tas fram."); }
    finally { setLaddar(false); }
  };
  const beskriven = !!risk && riskTillrackligtBeskriven({ titel: risk.titel, beskrivning: plain(risk.beskrivning), orsak: plain(risk.orsak), konsekvens: plain(risk.konsekvens) });
  const forslagFor = (id: string) => forslag?.find((x) => x.malId === id);
  const ejValda = (forslag ?? []).filter((x) => !value.includes(x.malId));
  return <section className="space-y-3 border-t border-border pt-4">
    <Button type="button" variant="ghost" className="h-auto w-full justify-between whitespace-normal px-0 text-left" onClick={() => setOppen(!oppen)} aria-expanded={oppen}>
      <span className="flex items-center gap-2"><Link2 className="h-4 w-4 shrink-0 text-brand-teal" />Vilka verksamhetsmål kan risken påverka? (valfritt)</span>
      <ChevronDown className={`ml-2 h-4 w-4 shrink-0 transition-transform ${oppen ? "rotate-180" : ""}`} />
    </Button>
    <p className="text-xs text-muted-foreground">{value.length ? `${value.length} mål valda. ` : "Ingen målkoppling vald. "}Alla risker behöver inte höra till ett mål.</p>
    {oppen && <div className="space-y-2">
      {risk && mal.length > 0 && <div className="flex flex-wrap items-center gap-2 rounded-md border border-brand-teal/30 bg-brand-teal/5 p-3">
        <Button type="button" size="sm" variant="outline" onClick={foresla} disabled={laddar || !beskriven}>{laddar ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Wand2 className="mr-1 h-4 w-4" />}{laddar ? "Rodret läser…" : forslag ? "Föreslå igen" : "Föreslå mål som kan påverkas"}</Button>
        {ejValda.length > 0 && <Button type="button" size="sm" variant="ghost" onClick={() => onChange([...new Set([...value, ...ejValda.map((x) => x.malId)])])}>Ta med alla förslag ({ejValda.length})</Button>}
        <p className="w-full text-xs text-muted-foreground">{!beskriven ? RISK_UNDERLAG_TEXT : forslag === null ? "Rodret läser hur ni beskrivit risken och markerar mål som den kan påverka. Inget kryssas i automatiskt." : forslag.length ? `Rodret föreslår ${forslag.length} mål, markerade nedan. Ni väljer själva vilka som tas med.` : kommentar || "Rodret hittade inget mål som risken tydligt påverkar."}</p>
      </div>}
      {loading ? <p className="text-sm text-muted-foreground">Hämtar enhetens mål…</p> : error ? <p role="alert" className="text-sm text-destructive">Målen kunde inte hämtas. Försök igen innan du ändrar kopplingen.</p> : !mal.length ? <p className="text-sm text-muted-foreground">Enheten har inga verksamhetsmål för det valda året. Du kan koppla mål senare.</p> : mal.map((m) => <div key={m.id} className={`flex items-start gap-3 rounded-md border bg-card p-3 ${forslagFor(m.id) ? "border-brand-teal/50" : "border-border"}`}>
        <Checkbox id={`risk-mal-${m.id}`} checked={value.includes(m.id)} onCheckedChange={(checked) => onChange(checked === true ? [...new Set([...value, m.id])] : value.filter((id) => id !== m.id))} className="mt-0.5" />
        <div className="min-w-0">
          <Label htmlFor={`risk-mal-${m.id}`} className="cursor-pointer break-words text-sm leading-relaxed">{m.titel}</Label>
          {forslagFor(m.id) && <p className="mt-1 text-xs text-muted-foreground"><span className="mr-1 rounded bg-brand-teal/10 px-1.5 py-0.5 font-medium text-brand-teal">Förslag</span>{forslagFor(m.id)?.motivering}</p>}
        </div>
      </div>)}
    </div>}
  </section>;
}

export function RiskMalKoppling({ riskId, enhetId, ar, kanRedigera }: { riskId: string; enhetId: string; ar: number; kanRedigera: boolean }) {
  const qc = useQueryClient();
  const koppling = useQuery({ queryKey: ["risk-mal", riskId], queryFn: () => fetchRiskMal(riskId) });
  const mal = useQuery({ queryKey: ["risk-mal-val", enhetId, ar], queryFn: async () => malForRisk(await fetchVerksamhetsmal(ar), enhetId, ar), enabled: kanRedigera });
  const [utkast, setUtkast] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (!utkast || !kanRedigera) return;
    setBusy(true);
    try {
      await sparaRiskMal(riskId, utkast);
      await qc.invalidateQueries({ queryKey: ["risk-mal", riskId] });
      void qc.invalidateQueries({ queryKey: ["mal-risker"] });
      void qc.invalidateQueries({ queryKey: ["ik-risk", riskId] });
      setUtkast(null);
      toast.success("Målkopplingarna sparades");
    } catch { toast.error("Målkopplingarna kunde inte sparas. Försök igen."); }
    finally { setBusy(false); }
  };
  return <section aria-labelledby="risk-mal-rubrik" className="space-y-4 py-6 sm:py-8">
    <div className="flex flex-wrap items-center justify-between gap-3"><h2 id="risk-mal-rubrik" className="flex min-w-0 items-start gap-2 text-lg font-bold"><Link2 className="mt-1 h-5 w-5 shrink-0 text-brand-teal" />Verksamhetsmål som risken kan påverka</h2>
      {kanRedigera && utkast === null && <Button variant="outline" className="min-h-11" disabled={!koppling.data || mal.isPending || mal.isError} onClick={() => setUtkast(valdaRiskMal((koppling.data ?? []).map((k) => k.mal_id), mal.data ?? []))}><Pencil className="mr-1 h-4 w-4" />Ändra koppling</Button>}
    </div>
    {koppling.isPending ? <p className="text-sm text-muted-foreground">Hämtar målkopplingar…</p> : koppling.isError ? <p role="alert" className="text-sm text-destructive">Målkopplingarna kunde inte hämtas. <Button variant="link" onClick={() => void koppling.refetch()}>Försök igen</Button></p> : utkast !== null ? <>
      <RiskMalVal key="redigera" mal={mal.data ?? []} value={utkast} onChange={setUtkast} loading={mal.isPending} error={mal.isError} />
      <div className="flex gap-2"><Button onClick={save} disabled={busy || mal.isError || mal.isPending}><Save className="mr-1 h-4 w-4" />{busy ? "Sparar…" : "Spara målkopplingar"}</Button><Button variant="ghost" disabled={busy} onClick={() => setUtkast(null)}>Avbryt</Button></div>
    </> : !koppling.data.length ? <p className="py-1 text-sm leading-relaxed text-muted-foreground">Inga verksamhetsmål kopplade.</p> : <ul className="divide-y divide-border">{koppling.data.map((k) => <li key={k.mal_id} className="py-3 first:pt-0 last:pb-0">{k.verksamhetsmal ? <Link className="block break-words text-base font-medium leading-relaxed text-brand-teal underline-offset-4 hover:underline" to="/mal/$malId" params={{ malId: k.mal_id }}>{k.verksamhetsmal.titel}</Link> : <span className="text-sm text-muted-foreground">Kopplat mål kan inte visas med din behörighet.</span>}</li>)}</ul>}
  </section>;
}

export function MalRiskKoppling({ malId, enhetId, ar }: { malId: string; enhetId: string; ar: number }) {
  const risker = useQuery({ queryKey: ["mal-risker", malId], queryFn: () => fetchMalRisker(malId) });
  const synliga = (risker.data ?? []).filter((r) => r.internkontrollplan?.enhet_id === enhetId && r.internkontrollplan.ar === ar);
  if (risker.isPending || (!risker.isError && !synliga.length)) return null;
  return <section className="mb-6 space-y-3 border-y border-border py-5">
    <h2 className="flex items-center gap-2 font-semibold"><AlertTriangle className="h-4 w-4 text-brand-burgundy" />Risker som kan påverka målet</h2>
    {risker.isError ? <p className="text-sm text-destructive">Riskkopplingarna kunde inte hämtas. <Button variant="link" onClick={() => void risker.refetch()}>Försök igen</Button></p> : synliga.map((r) => <Link key={r.id} to="/intern-kontroll/risk/$riskId" params={{ riskId: r.id }} className="block rounded-md border border-border bg-card p-3 hover:border-brand-teal/40"><span className="block text-sm font-semibold">{r.titel}</span><span className="mt-1 block text-xs text-muted-foreground">{riskensHantering(r.ikp_status)}{r.status === "avslutad" ? " · Avslutad" : ""}</span></Link>)}
  </section>;
}