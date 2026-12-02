import { MalHallbarhetForslag, HbForeslaKnapp, useHbBedomningar } from "@/components/mal-hallbarhet-forslag";
import { createFileRoute, Link, Navigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useState } from "react";
import { z } from "zod";
import { usePermissions } from "@/hooks/use-permissions";
import { fetchVerksamhetsmal, fetchOrganisationsenheter, fetchProfiler, fetchMattForMal, fetchAktiviteterForMal, fetchAffarsplansmal, type Verksamhetsmal, MAL_STATUS_LABEL } from "@/lib/data";
import { granskningsAntal } from "@/lib/enhetsgranskning-regler";
import { Enhetsaterkoppling } from "@/components/enhetsaterkoppling";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Stycken } from "@/components/stycken";
import { ArrowLeft, ArrowRight, LockKeyhole, RefreshCw, ClipboardList, MessagesSquare, Gauge, ListChecks, Building2, Leaf, UserRound } from "lucide-react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import { Enhetsbedomning, useEnhetsbedomning } from "@/components/enhetsbedomning";
import { useEnhetsvy } from "@/hooks/use-enhetsvy";

export const Route = createFileRoute("/_authenticated/affarsplan/granskning/enhet/$enhetId")({
  validateSearch: (s) => z.object({ ar: z.coerce.number().int().optional() }).parse(s),
  head: () => ({ meta: [
    { title: "Granska enhetens mål | Rodret Organisationen" },
    { name: "description", content: "Gemensam genomgång av enhetens mål och samlad återkoppling i Rodret." },
    { property: "og:title", content: "Granska enhetens mål | Rodret Organisationen" },
    { property: "og:description", content: "Gemensam genomgång av enhetens mål och samlad återkoppling i Rodret." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: Enhetsgranskning,
});

function Enhetsgranskning() {
  const { enhetId } = Route.useParams();
  const { ar: valtAr } = Route.useSearch();
  const ar = valtAr ?? new Date().getFullYear();
  const perm = usePermissions();
  const mal = useQuery({ queryKey: ["mal-lista", ar], queryFn: () => fetchVerksamhetsmal(ar) });
  const enheter = useQuery({ queryKey: ["organisationsenhet"], queryFn: fetchOrganisationsenheter });
  const [visaGodkanda, setVisaGodkanda] = useState(true);
  const [flik, setFlik] = useState("mal");
  const arbete = useEnhetsbedomning(enhetId, ar);
  const profiler = useQuery({ queryKey: ["profiler"], queryFn: fetchProfiler });
  const grupp = useQuery({ queryKey: ["granskargrupp"], queryFn: async () => { const { data, error } = await supabase.from("affarsplan_grupp").select("user_id"); if (error) throw error; return data ?? []; } });
  const fordelning = useQuery({ queryKey: ["mal-granskare"], queryFn: async () => { const { data, error } = await supabase.from("mal_granskare").select("mal_id, granskare_id"); if (error) throw error; return data ?? []; } });
  const jag = useQuery({ queryKey: ["jag-id"], queryFn: async () => (await supabase.auth.getUser()).data.user?.id ?? null });
  const [baraMina, setBaraMina] = useState(false);
  const [baraHb, setBaraHb] = useState(false);
  const hb = useHbBedomningar();
  const inomVy = useEnhetsvy(enhetId, "/mal");
  if (perm.loading) return <p>Laddar…</p>;
  if (!perm.isGranskare) return <Navigate to="/hem" />;
  if (!inomVy) return null;
  const alla = (mal.data ?? []).filter((m) => m.enhet_id === enhetId);
  const antal = granskningsAntal(alla);
  return <div className="space-y-8 pb-8">
    <Button variant="ghost" size="sm" asChild className="-ml-3"><Link to="/affarsplan/granskning/lista"><ArrowLeft className="mr-2 h-4 w-4" />Alla enheter</Link></Button>
    <Tabs value={flik} onValueChange={setFlik} className="gap-6">
      <TabsList className="grid h-auto w-full grid-cols-3 gap-2 rounded-xl bg-primary p-2 shadow-md">
        <TabsTrigger value="mal" className="min-w-0 whitespace-normal rounded-lg px-2 py-3 text-sm font-semibold text-primary-foreground/85 hover:bg-primary-foreground/10 hover:text-primary-foreground data-[state=active]:bg-card data-[state=active]:text-primary data-[state=active]:shadow-sm"><ClipboardList className="hidden h-4 w-4 shrink-0 sm:block" />1. Granska målen</TabsTrigger>
        <TabsTrigger value="arbete" className="min-w-0 whitespace-normal rounded-lg px-2 py-3 text-sm font-semibold text-primary-foreground/85 hover:bg-primary-foreground/10 hover:text-primary-foreground data-[state=active]:bg-card data-[state=active]:text-primary data-[state=active]:shadow-sm"><LockKeyhole className="hidden h-4 w-4 shrink-0 sm:block" />2. Samlad bedömning</TabsTrigger>
        <TabsTrigger value="dialog" className="min-w-0 whitespace-normal rounded-lg px-2 py-3 text-sm font-semibold text-primary-foreground/85 hover:bg-primary-foreground/10 hover:text-primary-foreground data-[state=active]:bg-card data-[state=active]:text-primary data-[state=active]:shadow-sm"><MessagesSquare className="hidden h-4 w-4 shrink-0 sm:block" />3. Skickad återkoppling</TabsTrigger>
      </TabsList>
    <header className="mt-4 space-y-6 border border-border border-t-4 border-t-brand-teal bg-card p-6 shadow-sm sm:p-8">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4"><h1 className="min-w-0 break-words text-3xl font-bold">{enheter.data?.find((e) => e.id === enhetId)?.namn ?? "Enhetens mål"}</h1><Badge variant="outline" className="shrink-0 text-sm">{ar}</Badge></div>
      <div className="border-t border-border" />
      <dl className="grid gap-4 sm:grid-cols-3 sm:divide-x sm:divide-border">
        {[{ antal: antal.attGranska, text: "Att granska", ikon: ClipboardList }, { antal: antal.komplettering, text: "Hos chefen för komplettering", ikon: RefreshCw }, { antal: antal.godkanda, text: "Godkända", ikon: ListChecks }].map(({antal:n,text,ikon:Ikon}) => <div key={text} className="flex min-w-0 items-center gap-3 sm:pl-5 first:pl-0"><Ikon className="h-5 w-5 shrink-0 text-muted-foreground" /><dd className="text-2xl font-bold tabular-nums">{n}</dd><dt className="min-w-0 text-sm font-medium">{text}</dt></div>)}
      </dl>
    </header>
      <TabsContent value="mal" className="space-y-6">
        <section className="space-y-6">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3"><h2 className="min-w-0 text-xl font-bold">Enhetens mål</h2><div className="flex shrink-0 flex-wrap items-center gap-5"><Label className="flex cursor-pointer items-center gap-2"><Checkbox checked={baraMina} onCheckedChange={(v) => setBaraMina(v === true)} />Bara mål jag granskar</Label><Label className="flex cursor-pointer items-center gap-2"><Checkbox checked={visaGodkanda} onCheckedChange={(v) => setVisaGodkanda(v === true)} />Visa godkända</Label><Label className="flex cursor-pointer items-center gap-2"><Checkbox checked={baraHb} onCheckedChange={(v) => setBaraHb(v === true)} />Bara hållbarhetsförslag att bedöma</Label></div></div>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-status-green/40 bg-status-green/5 p-4"><p className="max-w-2xl text-sm"><span className="font-semibold">Hållbarhetskoppling:</span> {alla.filter((m) => hb.data?.some((h) => h.mal_id === m.id && h.status === "forslag" && !m.har_hallbarhet)).length} förslag väntar på bedömning för enheten. AI läser de mål där enheten inte svarat Ja – ni godkänner, ändrar eller avvisar på varje målkort.</p><HbForeslaKnapp ar={ar} enhetId={enhetId} /></div>
          <details className="border-y border-border py-4"><summary className="cursor-pointer text-sm font-semibold">Gemensamt granskningsstöd</summary><ul className="mt-4 grid list-disc gap-x-8 gap-y-3 pl-5 text-sm leading-relaxed md:grid-cols-2"><li>Beskriver målet ett önskat resultat, inte bara något som ska göras?</li><li>Är kopplingen till enhetens uppdrag och affärsmålet tydlig?</li><li>Går det att följa upp om målet nås?</li><li>Bidrar aktiviteterna rimligt till målet?</li></ul></details>
          {mal.isError ? <p role="alert">Målen kunde inte läsas.</p> : mal.isPending ? <p>Laddar mål…</p> : alla.length === 0 ? <p className="text-muted-foreground">Inga mål för enheten detta år.</p> : <>{alla.length > 0 && <p className="text-sm text-muted-foreground">{alla.filter((m) => !fordelning.data?.some((f) => f.mal_id === m.id)).length} av {alla.length} mål saknar granskare. Dela upp målen genom att välja granskare på varje mål.</p>}{[...alla].sort((a,b) => a.titel.localeCompare(b.titel,"sv")).map((m,i) => ({ m, nr: i+1 })).filter(({ m }) => (visaGodkanda || m.status !== "godkand") && (!baraHb || (!m.har_hallbarhet && hb.data?.some((h) => h.mal_id === m.id && h.status === "forslag"))) && (!baraMina || fordelning.data?.some((f) => f.mal_id === m.id && f.granskare_id === jag.data))).map(({ m, nr }) => <Enhetsmal key={m.id} m={m} nr={nr} granskareId={fordelning.data?.find((f) => f.mal_id === m.id)?.granskare_id ?? null} jagId={jag.data ?? null} granskare={(profiler.data ?? []).filter((p) => grupp.data?.some((g) => g.user_id === p.id)).map((p) => ({ id: p.id, namn: p.namn ?? "Målgranskare" }))} />)}</>}
        </section>
      </TabsContent>
      <TabsContent value="arbete" forceMount className="mt-4 data-[state=inactive]:hidden"><Enhetsbedomning key={`${enhetId}-${ar}`} enhetId={enhetId} ar={ar} mal={alla} /></TabsContent>
      <TabsContent value="dialog"><Enhetsaterkoppling enhetId={enhetId} ar={ar} alltid /></TabsContent>
    </Tabs>
  </div>;
}

function Enhetsmal({ m, nr, granskareId, jagId, granskare }: { m: Verksamhetsmal; nr: number; granskareId: string | null; jagId: string | null; granskare: { id: string; namn: string }[] }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  async function valj(id: string) {
    setBusy(true);
    try {
      const { error } = id === "ingen" ? await supabase.from("mal_granskare").delete().eq("mal_id", m.id) : await supabase.from("mal_granskare").upsert({ mal_id: m.id, granskare_id: id, satt_av: jagId ?? undefined, updated_at: new Date().toISOString() });
      if (error) throw error;
      await qc.invalidateQueries({ queryKey: ["mal-granskare"] });
      toast.success(id === "ingen" ? "Granskaren är borttagen från målet" : id === jagId ? "Du granskar nu detta mål" : "Granskare är vald för målet");
    } catch (e) { toast.error("Kunde inte välja granskare", { description: String((e as { message?: string }).message ?? e) }); }
    finally { setBusy(false); }
  }
  const mitt = granskareId != null && granskareId === jagId;
  const matt = useQuery({ queryKey: ["matt", m.id], queryFn: () => fetchMattForMal(m.id) });
  const aktiviteter = useQuery({ queryKey: ["aktivitet", m.id], queryFn: () => fetchAktiviteterForMal(m.id) });
  const affars = useQuery({ queryKey: ["affars", m.ar], queryFn: () => fetchAffarsplansmal(m.ar) });
  return <article className={`overflow-hidden rounded-xl border bg-card shadow-sm transition-shadow hover:shadow-md ${mitt ? "border-primary/40 ring-1 ring-primary/20" : "border-border"}`}>
    <header className="relative border-b border-border bg-gradient-to-r from-muted/70 to-card px-5 py-6 sm:px-7">
      <span aria-hidden className="absolute inset-y-0 left-0 w-1.5 bg-primary" />
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4">
        <div className="flex min-w-0 items-start gap-4"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-base font-bold tabular-nums text-primary-foreground shadow-sm">{nr}</span><div className="min-w-0"><p className="text-xs font-semibold uppercase tracking-wider text-primary">Mål {nr}</p><h3 className="mt-1 min-w-0 break-words text-xl font-bold leading-snug">{m.titel}</h3></div></div>
        <Badge variant="outline" className="max-w-36 whitespace-normal rounded-full bg-card px-3 py-1 text-center leading-relaxed">{MAL_STATUS_LABEL[m.status]}</Badge>
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-3 rounded-lg border border-border bg-card px-4 py-3">
        <UserRound className="h-4 w-4 shrink-0 text-brand-teal" /><span className="text-sm font-semibold">Granskas av</span>
        <Select disabled={busy} value={granskareId ?? "ingen"} onValueChange={(v) => void valj(v)}><SelectTrigger aria-label={`Granskare för mål ${nr}`} className="h-9 w-full bg-card sm:w-60"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="ingen">Ingen vald</SelectItem>{granskare.map((g) => <SelectItem key={g.id} value={g.id}>{g.namn}</SelectItem>)}</SelectContent></Select>
        {!mitt && jagId && granskare.some((g) => g.id === jagId) && <Button size="sm" variant="outline" className="border-brand-teal text-brand-teal" disabled={busy} onClick={() => void valj(jagId)}>Jag tar detta mål</Button>}
        {mitt && <Badge className="rounded-full bg-brand-teal text-primary-foreground hover:bg-brand-teal">Ditt mål att granska</Badge>}
      </div>
    </header>
    <div className="space-y-6 p-5 sm:p-7">
      <div className="space-y-2 rounded-lg bg-muted/40 p-4"><h4 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground"><Building2 className="h-4 w-4" />Affärsmål</h4><p className="max-w-prose text-sm leading-relaxed">{affars.data?.find((a) => a.id === m.affarsplansmal_id)?.titel ?? (affars.isPending ? "Laddar affärsmål…" : "Ingen koppling angiven")}</p></div>
      {m.beskrivning && <div className="space-y-2"><h4 className="text-sm font-semibold">Beskrivning av målet</h4><Stycken text={m.beskrivning} className="max-w-prose text-base leading-relaxed" /></div>}
      {m.har_hallbarhet && <div className="space-y-2 border-l-4 border-brand-teal pl-4"><h4 className="flex items-center gap-2 text-sm font-semibold text-brand-teal"><Leaf className="h-4 w-4" />Hållbarhetsperspektiv</h4><Stycken text={m.hallbarhet_bidrag || "Hållbarhetsbidraget är inte beskrivet ännu."} className="max-w-prose text-sm leading-relaxed" />{m.hallbarhet_bidrag2 && <Stycken text={m.hallbarhet_bidrag2} className="max-w-prose text-sm leading-relaxed" />}</div>}
      {!m.har_hallbarhet && <MalHallbarhetForslag malId={m.id} />}
      <div className="grid gap-6 border-t border-border pt-5 md:grid-cols-2">
        <div className="min-w-0"><h4 className="mb-3 flex items-center gap-2 font-semibold"><Gauge className="h-4 w-4 text-muted-foreground" />Nyckeltal <span className="text-sm font-normal text-muted-foreground">({matt.data?.length ?? "…"})</span></h4>{matt.isError ? <p role="alert">Kunde inte läsa nyckeltalen.</p> : matt.isPending ? <p className="text-sm text-muted-foreground">Laddar nyckeltal…</p> : !matt.data?.length ? <p className="text-sm text-muted-foreground">Inga nyckeltal</p> : <ol className="space-y-3">{matt.data.map((v,i) => <li key={v.id} className="flex items-start gap-2 text-sm leading-relaxed"><span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-bold text-primary">{i+1}</span><div className="min-w-0 break-words"><p className="font-medium">{v.namn}</p>{v.malvarde != null && <p className="text-muted-foreground">Målvärde: {v.malvarde.toLocaleString("sv-SE")} {v.enhet_text}</p>}</div></li>)}</ol>}</div>
        <div className="min-w-0"><h4 className="mb-3 flex items-center gap-2 font-semibold"><ListChecks className="h-4 w-4 text-muted-foreground" />Aktiviteter <span className="text-sm font-normal text-muted-foreground">({aktiviteter.data?.length ?? "…"})</span></h4>{aktiviteter.isError ? <p role="alert">Kunde inte läsa aktiviteterna.</p> : aktiviteter.isPending ? <p className="text-sm text-muted-foreground">Laddar aktiviteter…</p> : !aktiviteter.data?.length ? <p className="text-sm text-muted-foreground">Inga aktiviteter</p> : <ol className="space-y-3">{aktiviteter.data.map((a,i) => <li key={a.id} className="flex items-start gap-2 text-sm leading-relaxed"><span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-bold text-primary">{i+1}</span><span className="min-w-0 break-words">{a.titel}</span></li>)}</ol>}</div>
      </div>
    </div>
    <footer className="flex justify-end border-t border-border bg-muted/30 px-5 py-4 sm:px-7"><Button variant={m.status === "inskickad" ? "default" : "outline"} className="h-11 w-full sm:w-auto" asChild><Link to="/affarsplan/granskning/$malId" params={{ malId: m.id }}>{m.status === "inskickad" ? "Granska och fatta beslut" : "Öppna målet"}<ArrowRight className="ml-2 h-4 w-4" /></Link></Button></footer>
  </article>;
}

