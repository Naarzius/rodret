import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useBlocker } from "@tanstack/react-router";
import { CheckCircle2, ChevronDown, ChevronRight, Eye, History, ListChecks, Loader2, Lock, Save, Wallet } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { usePermissions } from "@/hooks/use-permissions";
import { fetchEkonomikommentarerForPeriod, type Ekonomikommentar, type Organisationsenhet, type Verksamhetsmal } from "@/lib/data";
import { BUDGET_FRAGOR, budgetStatus, harBudgetInnehall, laggTillBudgetRubriker } from "@/lib/budgetkommentar";
import { saneraRikText, plainTillRikText } from "@/lib/rik-text";
import { Button } from "@/components/ui/button";
import { RichText, RikTextVisning } from "@/components/rik-text";
import { usePeriodOppen } from "@/components/period-las";
import { EnhetsplanExport } from "@/components/enhetsplan-export";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";

const STATUS = { saknas: "Inte påbörjad", utkast: "Sparat utkast", klar: "Klarmarkerad" };

export function BudgetPlanering({ enhetId, namn, ar, orgs, mal, scopeIds }: {
  enhetId: string | null; namn: string; ar: number; orgs: Organisationsenhet[]; mal: Verksamhetsmal[]; scopeIds: Set<string>;
}) {
  const kommentarer = useQuery({ queryKey: ["ekonomi", ar, "Budget"], queryFn: () => fetchEkonomikommentarerForPeriod(ar, "Budget") });
  const [visaOversikt, setVisaOversikt] = useState(false);
  const [oppetId, setOppetId] = useState<string | null>(null);
  const enheter = orgs.filter((o) => scopeIds.has(o.id));
  const rows = kommentarer.data ?? [];
  const egen = rows.find((r) => r.enhet_id === enhetId) ?? null;
  const klara = rows.filter((r) => scopeIds.has(r.enhet_id) && budgetStatus(r.kommentar, r.klarmarkerad_at) === "klar").length;
  return <>
    <section className="mt-6 border-y border-border bg-card p-5 text-card-foreground sm:p-6" aria-labelledby="budget-rubrik">
      <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1fr)_auto] xl:items-start">
        <div className="min-w-0">
          <h2 id="budget-rubrik" className="font-sans text-xl font-bold text-brand-ink">2. Kommentar till budgeten</h2>
          <p className="mt-2 font-serif text-base text-muted-foreground">{enhetId ? `${namn} · ${ar}. ` : `${ar}. `}Budgetsiffrorna registreras i ekonomisystemet. Här beskriver ni antaganden, prioriteringar och osäkerheter.</p>
        </div>
        {enhetId && <div className="min-w-0 justify-self-start xl:justify-self-end"><EnhetsplanExport enhetId={enhetId} namn={namn} ar={ar} /></div>}
      </div>
      {!enhetId ? <p className="mt-5 border-y border-border bg-muted p-4 text-sm">Välj en enhet i ”Vy för” för att skriva dess budgetkommentar. Överblicken för hela Organisationen finns nedanför.</p>
        : kommentarer.isPending ? <p className="mt-6 flex items-center gap-2 text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Hämtar budgetkommentaren…</p>
        : kommentarer.isError ? <div className="mt-6"><p>Budgetkommentaren kunde inte hämtas. Ingen text har ändrats.</p><Button className="mt-3" variant="outline" onClick={() => void kommentarer.refetch()}>Försök igen</Button></div>
        : <BudgetEditor key={`${enhetId}-${ar}`} enhetId={enhetId} namn={namn} ar={ar} row={egen} />}
    </section>
    {enheter.length > 1 && <section className="mt-4 border-y border-border bg-card px-3 py-3 text-card-foreground">
      <Button variant="ghost" className="h-auto w-full justify-start whitespace-normal text-left" onClick={() => setVisaOversikt(!visaOversikt)} aria-expanded={visaOversikt}>
        {visaOversikt ? <ChevronDown className="mr-2 h-4 w-4 shrink-0" /> : <ChevronRight className="mr-2 h-4 w-4 shrink-0" />}
        Budgetöverblick · {namn}{!kommentarer.isPending && !kommentarer.isError && ` · ${klara} av ${enheter.length} enheter klarmarkerade`}
      </Button>
      {visaOversikt && <div className="mt-4 divide-y divide-border">
        {kommentarer.isError ? <p className="py-4 text-muted-foreground">Budgetstatus kunde inte hämtas. Försök igen ovanför.</p> : kommentarer.isPending ? <p>Hämtar budgetstatus…</p> : enheter.map((e) => {
          const row = rows.find((r) => r.enhet_id === e.id);
          const status = budgetStatus(row?.kommentar, row?.klarmarkerad_at);
          const antalMal = mal.filter((m) => m.enhet_id === e.id).length;
          return <div key={e.id} className="py-3">
            <Button variant="ghost" className="h-auto w-full justify-between gap-3 whitespace-normal text-left" onClick={() => setOppetId(oppetId === e.id ? null : e.id)} aria-expanded={oppetId === e.id}>
              <span className="flex min-w-0 items-center gap-2">{oppetId === e.id ? <ChevronDown className="h-4 w-4 shrink-0" /> : <ChevronRight className="h-4 w-4 shrink-0" />}{e.namn}</span>
              <span className="flex shrink-0 flex-col items-end gap-1 text-xs text-muted-foreground"><span className={status === "klar" ? "text-brand-green" : ""}>{STATUS[status]}</span><span>{antalMal} mål</span></span>
            </Button>
            {oppetId === e.id && <div className="px-4 py-3 font-serif">{row?.kommentar ? <RikTextVisning text={row.kommentar} /> : <p className="text-muted-foreground">Ingen budgetkommentar för {ar} ännu.</p>}</div>}
          </div>;
        })}
      </div>}
    </section>}
  </>;
}

function BudgetEditor({ enhetId, namn, ar, row }: { enhetId: string; namn: string; ar: number; row: Ekonomikommentar | null }) {
  const qc = useQueryClient();
  const { user } = useAuth();
  const { kanRedigeraMal, arController } = usePermissions();
  const oppen = usePeriodOppen(ar, "Budget");
  const [value, setValue] = useState(row?.kommentar ?? "");
  const [sparad, setSparad] = useState(row?.kommentar ?? "");
  const version = useRef(row?.updated_at ?? null);
  const [preview, setPreview] = useState(false);
  const [historik, setHistorik] = useState(false);
  const [kopiera, setKopiera] = useState(false);
  const [draftReady, setDraftReady] = useState(false);
  const draftKey = user ? `rodret-budget-utkast:${user.id}:${enhetId}:${ar}` : null;
  const dirty = value !== sparad;
  const canEdit = (kanRedigeraMal(enhetId) || arController) && oppen.data === true && draftReady;
  const blocker = useBlocker({ shouldBlockFn: () => dirty, enableBeforeUnload: dirty, withResolver: true });
  const tidigare = useQuery({
    queryKey: ["budget-tidigare", enhetId, ar - 1], enabled: historik,
    queryFn: async () => {
      const res = await supabase.from("ekonomikommentar").select("kommentar").eq("enhet_id", enhetId).eq("ar", ar - 1).eq("period", "Budget").maybeSingle();
      if (res.error) throw res.error;
      return res.data;
    },
  });
  useEffect(() => {
    if (dirty) return;
    setValue(row?.kommentar ?? ""); setSparad(row?.kommentar ?? ""); version.current = row?.updated_at ?? null;
  }, [row, dirty]);
  useEffect(() => {
    if (!draftKey) return;
    try {
      const raw = sessionStorage.getItem(draftKey);
      if (raw) {
        const draft: unknown = JSON.parse(raw);
        if (draft && typeof draft === "object" && "text" in draft && "base" in draft && "version" in draft && typeof draft.text === "string" && typeof draft.base === "string" && (typeof draft.version === "string" || draft.version === null)) {
          setValue(draft.text); setSparad(draft.base); version.current = draft.version;
          toast.info("Din osparade budgettext finns kvar", { description: "Kontrollera texten och spara när du är nöjd." });
        }
      }
    } catch { /* A blocked browser store must not block editing. */ }
    setDraftReady(true);
  }, [draftKey]);
  useEffect(() => {
    if (!draftReady || !draftKey) return;
    try {
      if (dirty) sessionStorage.setItem(draftKey, JSON.stringify({ text: value, base: sparad, version: version.current }));
      else sessionStorage.removeItem(draftKey);
    } catch { /* Explicit save remains available when browser storage is blocked. */ }
  }, [draftKey, draftReady, dirty, value, sparad]);
  const save = useMutation({
    mutationFn: async (klar: boolean | null) => {
      if (!canEdit || !user) throw new Error("Budgetkommentaren är i läsläge.");
      const kommentar = saneraRikText(plainTillRikText(value));
      const payload = { kommentar, ...(klar === null ? {} : { klarmarkerad_at: klar ? new Date().toISOString() : null, klarmarkerad_av: klar ? user.id : null }) };
      const res = row
        ? await supabase.from("ekonomikommentar").update(payload).eq("id", row.id).eq("updated_at", version.current ?? row.updated_at).select("*").maybeSingle()
        : await supabase.from("ekonomikommentar").insert({ ...payload, enhet_id: enhetId, ar, period: "Budget", skapad_av: user.id }).select("*").single();
      if (res.error) {
        if (res.error.code === "23505") throw new Error("En annan person har sparat en kommentar. Din text finns kvar. Ladda om och jämför innan du ersätter något.");
        throw res.error;
      }
      if (!res.data) throw new Error("Kommentaren har ändrats av en annan person. Din text finns kvar. Ladda om och jämför innan du ersätter något.");
      return res.data;
    },
    onSuccess: (saved, klar) => {
      version.current = saved.updated_at; setValue(saved.kommentar ?? ""); setSparad(saved.kommentar ?? "");
      qc.setQueryData<Ekonomikommentar[]>(["ekonomi", ar, "Budget"], (rows) => [...(rows ?? []).filter((r) => r.enhet_id !== enhetId), saved]);
      void qc.invalidateQueries({ queryKey: ["ekonomi", ar, "Budget"] });
      toast.success(klar === true ? "Budgetkommentaren är sparad och klarmarkerad" : klar === false ? "Klarmarkeringen är borttagen" : "Budgetkommentaren är sparad");
    },
    onError: (e: Error) => {
      if (e.message.includes("annan person")) toast.info("Jämför med den senast sparade kommentaren", { description: e.message });
      else toast.error("Kunde inte spara budgetkommentaren", { description: e.message });
    },
  });
  const status = dirty ? "Osparade ändringar" : STATUS[budgetStatus(row?.kommentar, row?.klarmarkerad_at)];
  const busy = save.isPending;
  return <div className="mt-6 space-y-5">
    <div className="grid min-w-0 border-y border-border xl:grid-cols-[minmax(0,1fr)_300px]">
    <div className="min-w-0 space-y-4 py-5 xl:pr-6">
    <div className="grid min-w-0 gap-3">
      <div className="flex flex-wrap gap-2">
        {canEdit && <Button variant="outline" disabled={busy} onClick={() => { setValue(laggTillBudgetRubriker(value)); setPreview(false); }}><ListChecks className="mr-2 h-4 w-4" />Lägg till stödrubriker</Button>}
        <Button variant="ghost" onClick={() => setHistorik(!historik)} aria-expanded={historik}><History className="mr-2 h-4 w-4" />Kommentar från {ar - 1}</Button>
        <Button variant="ghost" disabled={!value} onClick={() => setPreview(!preview)} aria-pressed={preview}><Eye className="mr-2 h-4 w-4" />{preview ? "Tillbaka till texten" : "Förhandsvisa"}</Button>
      </div>
      <span role="status" className={dirty ? "text-sm font-semibold text-brand-teal" : "text-sm text-muted-foreground"}>{status}</span>
    </div>
    {historik && <div className="space-y-3 border-y border-border py-4">
      <h3 className="font-sans font-semibold">{namn} · budgetkommentar {ar - 1}</h3>
      {tidigare.isPending ? <p>Hämtar föregående års kommentar…</p> : tidigare.isError ? <><p>Kommentaren kunde inte hämtas.</p><Button variant="outline" onClick={() => void tidigare.refetch()}>Försök igen</Button></> : tidigare.data?.kommentar ? <><RikTextVisning text={tidigare.data.kommentar} />{canEdit && <Button variant="outline" disabled={busy} onClick={() => setKopiera(true)}>Använd som utgångspunkt</Button>}</> : <p className="text-muted-foreground">Ingen kommentar sparad för {ar - 1}.</p>}
    </div>}
    {oppen.isPending ? <p className="text-sm text-muted-foreground">Kontrollerar om planeringen är öppen…</p> : !canEdit && <p className="flex items-center gap-2 text-sm text-muted-foreground"><Lock className="h-4 w-4 shrink-0" />{oppen.isError ? "Periodens status kunde inte hämtas. Skrivning är tillfälligt avstängd." : oppen.data === false ? "Planeringen är stängd. Kommentaren visas i läsläge." : "Läsläge – du har inte rätt att redigera mål och budget för denna enhet."}</p>}
    {preview || !canEdit ? <div className="min-h-40 border-y border-border py-5">{value ? <RikTextVisning text={value} /> : <p className="font-serif text-muted-foreground">Ingen budgetkommentar ännu.</p>}</div> : <><label htmlFor="budget-text" className="block font-sans font-semibold"><Wallet className="mr-2 inline h-4 w-4 text-brand-teal" />Budgetkommentar · {namn} · {ar}</label><RichText id="budget-text" value={value} onChange={(e) => setValue(e.target.value)} rows={12} disabled={busy} placeholder="Beskriv det viktigaste med egna ord. Några meningar per punkt räcker." className="bg-card font-serif text-lg leading-relaxed [&_.rik-text-yta]:bg-card" /></>}
    <div className="grid min-w-0 gap-4 border-t border-border pt-4 2xl:grid-cols-[minmax(0,1fr)_auto] 2xl:items-center">
      <div className="min-w-0 space-y-1 text-sm text-muted-foreground"><p>{row?.updated_at && `Senast sparad ${new Date(row.updated_at).toLocaleString("sv-SE", { dateStyle: "short", timeStyle: "short" })}`}</p>{dirty && <p>Texten är inte sparad ännu.</p>}</div>
      {canEdit && <div className="flex flex-wrap gap-2"><Button variant="outline" disabled={!dirty || busy} onClick={() => save.mutate(null)}><Save className="mr-2 h-4 w-4" />{busy ? "Sparar…" : "Spara budgetkommentar"}</Button><Button disabled={busy || (!row?.klarmarkerad_at && !harBudgetInnehall(value))} variant={row?.klarmarkerad_at ? "outline" : "default"} onClick={() => save.mutate(!row?.klarmarkerad_at)}><CheckCircle2 className="mr-2 h-4 w-4" />{row?.klarmarkerad_at ? "Ångra klarmarkering" : "Spara och klarmarkera"}</Button></div>}
    </div>
    </div>
    <aside className="min-w-0 border-t border-border bg-brand-teal/5 p-5 xl:border-l xl:border-t-0" aria-label="Stöd för er kommentar">
      <h3 className="font-sans text-base font-bold text-brand-teal">Stöd för er kommentar</h3>
      <ol className="mt-5 space-y-5">{BUDGET_FRAGOR.map((f, i) => <li key={f.rubrik} className="flex min-w-0 gap-3"><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-teal font-sans text-sm font-bold text-primary-foreground">{i + 1}</span><div className="min-w-0"><h4 className="font-sans text-sm font-bold">{f.rubrik}</h4><p className="mt-1 font-serif text-sm leading-relaxed text-muted-foreground">{f.hjalp}</p></div></li>)}</ol>
    </aside>
    </div>
    <AlertDialog open={kopiera} onOpenChange={setKopiera}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Använd kommentaren från {ar - 1}?</AlertDialogTitle><AlertDialogDescription>{value ? "Texten i skrivrutan ersätts. " : ""}Föregående år ändras inte. Anpassa innehållet till {ar} och spara när du är nöjd.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Behåll min text</AlertDialogCancel><AlertDialogAction onClick={() => { if (tidigare.data?.kommentar) { setValue(tidigare.data.kommentar); setPreview(false); } }}>Använd tidigare kommentar</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
    <AlertDialog open={blocker.status === "blocked"}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Budgettexten är inte sparad</AlertDialogTitle><AlertDialogDescription>Vill du stanna och spara budgetkommentaren innan du lämnar sidan?</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel onClick={() => blocker.reset?.()}>Stanna kvar</AlertDialogCancel><AlertDialogAction onClick={() => blocker.proceed?.()}>Lämna utan att spara</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
  </div>;
}