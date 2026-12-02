import { createFileRoute } from "@tanstack/react-router";
import { Suspense, useEffect, useState } from "react";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, History, RefreshCw, Search } from "lucide-react";
import { PageContent, PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { usePermissions } from "@/hooks/use-permissions";
import { loggDetaljOptions, loggFilterOptions, loggOptions, type LoggRad } from "@/lib/handelselogg";
import { andradeLoggFalt, LOGG_SIDSTORLEK, loggHandelser, loggTyper, tommaLoggFilter, type LoggFilter } from "@/lib/handelselogg-regler";

export const Route = createFileRoute("/_authenticated/administration/handelselogg")({
  head: () => ({ meta: [
    { title: "Händelselogg · Rodret Organisationen" },
    { name: "description", content: "Administratörernas spårning av genomförda ändringar i Rodret." },
    { property: "og:title", content: "Händelselogg · Rodret Organisationen" },
    { property: "og:description", content: "Sök och följ skapade, ändrade och raderade uppgifter i Rodret." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: HandelseloggPage,
});

const faltNamn: Record<string, string> = {
  titel: "Titel", namn: "Namn", beskrivning: "Beskrivning", status: "Status", ar: "År", enhet_id: "Enhet", delomrade_id: "Delområde",
  agare: "Ansvarig", user_id: "Person", ansvarig_user_id: "Ansvarig person", ansvarig: "Ansvarig", role: "Systemroll", roll: "Enhetsroll",
  huvudansvarig: "Huvudansvarig", kan_redigera_mal: "Får redigera mål", kan_internkontroll: "Får arbeta med internkontroll", kan_se_hela_org: "Får se hela Organisationen",
  mal_id: "Mål", matt_id: "Nyckeltal", session_id: "Målverkstad", affarsplansmal_id: "Affärsmål", malvarde: "Målvärde", utgangsvarde: "Utgångsvärde",
  varde: "Värde", period: "Period", kommentar: "Kommentar", deadline: "Deadline", datum: "Datum", kalla: "Datakälla", enhet_text: "Måttenhet",
  frekvens: "Frekvens", riktning: "Riktning", typ: "Typ", delmal: "Delmål", beslut: "Beslut", beslutskommentar: "Beslutskommentar",
  utkast: "Målutkast", nulage_text: "Nuläge", onskat_lage: "Önskat läge", lage: "Steg", skapad_av: "Skapad av", sortering: "Ordning",
  overford_at: "Överförd", overford_av: "Överförd av", overford_mal_id: "Överfört mål", oppnad_at: "Öppnad", oppnad_av: "Öppnad av",
  oppnad_av_namn: "Öppnad av", last_at: "Låst", last_av: "Låst av", last_av_namn: "Låst av", motivering: "Motivering", hur_vet_vi: "Så vet vi att vi lyckats",
  gissningar: "Förberedelser", fokusomraden: "Fokusområden", oppna_fragor: "Öppna frågor", max_affarsmal: "Antal affärsmål", max_antal_mal: "Antal mål",
  anonyma_forslag: "Anonyma förslag", rostning_synlig: "Synlig omröstning", hyresgast_fokus: "Hyresgästfokus",
  deltagare: "Deltagare", slutar_vi_gora: "Det här slutar vi göra", hyresgast_omrade: "Förvaltningsområde", hyresgast_analys: "Hyresgästanalys",
};
function tid(value: string) {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Stockholm", dateStyle: "short", timeStyle: "medium" }).format(new Date(value));
}
function visningsVarde(value: unknown, key?: string, data?: { enhet_id: string | null; enhet_namn: string | null; actor_id: string | null; actor_namn: string | null }): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "Ja" : "Nej";
  if (value === "Budget") return "Planera verksamheten (mål & budget)";
  if (key === "enhet_id" && value === data?.enhet_id && data.enhet_namn) return data.enhet_namn;
  if (key === "skapad_av" && value === data?.actor_id && data.actor_namn) return data.actor_namn;
  const labels: Record<string, string> = { forbereds: "Förbereds", pagaende: "Pågående", avslutad: "Avslutad", overford: "Överförd", utkast: "Utkast", inskickad: "Inskickad", godkand: "Godkänd", avvisad: "Avvisad", facilitator: "Gemensam verkstad", medarbetare: "Redigerare", lasare: "Läsare", enhetschef: "Enhetschef", vice_chef: "Vice chef" };
  if (typeof value === "string" && labels[value]) return labels[value];
  if (typeof value === "object") return JSON.stringify(value, null, 2);
  return String(value);
}
function FilterVal({ label, value, options, onChange }: { label: string; value: string; options: { value: string; label: string }[]; onChange: (value: string) => void }) {
  return <label className="space-y-1.5 text-sm font-medium"><span>{label}</span>
    <Select value={value || "alla"} onValueChange={(v) => onChange(v === "alla" ? "" : v)}>
      <SelectTrigger aria-label={label} className="w-full min-w-0"><SelectValue /></SelectTrigger>
      <SelectContent><SelectItem value="alla">Alla</SelectItem>{options.map((opt) => <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>)}</SelectContent>
    </Select>
  </label>;
}
function HandelseloggPage() {
  const perm = usePermissions();
  if (perm.loading) return <PageContent><p className="text-muted-foreground">Läser in…</p></PageContent>;
  if (!perm.isAdmin) return <><PageHeader eyebrow="Administration" title="Händelselogg" /><PageContent><p>Endast administratörer kan läsa händelseloggen.</p></PageContent></>;
  return <LoggInnehall />;
}
function LoggInnehall() {
  const [filter, setFilter] = useState<LoggFilter>(tommaLoggFilter);
  const [sok, setSok] = useState("");
  const [selected, setSelected] = useState<LoggRad | null>(null);
  const queryClient = useQueryClient();
  const choices = useQuery(loggFilterOptions);
  const result = useQuery(loggOptions(filter));
  useEffect(() => { const timer = setTimeout(() => setFilter((old) => ({ ...old, sok, sida: 0 })), 300); return () => clearTimeout(timer); }, [sok]);
  const change = (key: keyof LoggFilter, value: string) => setFilter((old) => ({ ...old, [key]: value, sida: 0 }));
  const rows = result.data?.rows ?? [];
  const count = result.data?.count ?? 0;
  return <>
    <PageHeader eyebrow="Administration" title="Händelselogg" actions={<Button variant="outline" onClick={() => queryClient.invalidateQueries({ queryKey: ["handelselogg"] })} disabled={result.isFetching}><RefreshCw className="mr-2 h-4 w-4" />Uppdatera</Button>} />
    <PageContent>
      <div className="space-y-5">
        <div className="flex items-center gap-2 text-sm text-muted-foreground"><History className="h-4 w-4 shrink-0" /><p>Genomförda ändringar från 20 oktober 2026. Tid anges i svensk tid.</p></div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="space-y-1.5 text-sm font-medium sm:col-span-2"><span>Sök</span><div className="relative"><Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><Input aria-label="Sök händelser" className="pl-9" placeholder="Namn, enhet, innehåll eller id" value={sok} onChange={(e) => setSok(e.target.value)} /></div></label>
          <FilterVal label="Typ av innehåll" value={filter.typ} options={Object.entries(loggTyper).map(([value, label]) => ({ value, label }))} onChange={(v) => change("typ", v)} />
          <FilterVal label="Händelse" value={filter.handelse} options={Object.entries(loggHandelser).map(([value, label]) => ({ value, label }))} onChange={(v) => change("handelse", v)} />
          <FilterVal label="Person" value={filter.person} options={(choices.data?.people ?? []).map((p) => ({ value: p.id, label: p.namn ?? p.epost ?? p.id }))} onChange={(v) => change("person", v)} />
          <FilterVal label="Enhet" value={filter.enhet} options={(choices.data?.units ?? []).map((u) => ({ value: u.id, label: u.namn }))} onChange={(v) => change("enhet", v)} />
          <label className="space-y-1.5 text-sm font-medium"><span>Från datum</span><Input aria-label="Från datum" type="date" value={filter.fran} max={filter.till || undefined} onChange={(e) => change("fran", e.target.value)} /></label>
          <label className="space-y-1.5 text-sm font-medium"><span>Till datum</span><Input aria-label="Till datum" type="date" value={filter.till} min={filter.fran || undefined} onChange={(e) => change("till", e.target.value)} /></label>
        </div>
        <div className="flex items-center justify-between gap-3 border-b border-border pb-3"><p className="text-sm text-muted-foreground" aria-live="polite">{result.isPending ? "Läser händelser…" : `${count} händelser`}</p><Button variant="ghost" size="sm" onClick={() => { setSok(""); setFilter(tommaLoggFilter); }}>Rensa filter</Button></div>
        {choices.error && <p role="alert" className="text-destructive">Filtren kunde inte hämtas.</p>}
        {result.error ? <p role="alert" className="text-destructive">Händelserna kunde inte hämtas. Försök uppdatera sidan.</p> : !result.isPending && rows.length === 0 ? <p className="py-12 text-center text-muted-foreground">Inga händelser matchar dina val.</p> : <div className="overflow-x-auto rounded-md border border-border">
          <table className="w-full text-left text-sm"><thead className="bg-muted text-muted-foreground"><tr>{["Tid", "Person", "Händelse", "Innehåll", "Enhet", ""].map((label, i) => <th key={i} className="px-4 py-3 font-medium">{label}</th>)}</tr></thead><tbody className="divide-y divide-border bg-card">{rows.map((row) => <tr key={row.id} className="hover:bg-muted/50">
            <td className="whitespace-nowrap px-4 py-3 align-top tabular-nums">{tid(row.tid)}</td>
            <td className="min-w-36 px-4 py-3 align-top"><span>{row.actor_namn ?? (row.actor_id ? "Användare" : "System / automatisk ändring")}</span>{row.visa_som_id && <span className="mt-1 block text-xs text-muted-foreground">Visa som: {row.visa_som_namn ?? row.visa_som_id}</span>}</td>
            <td className="px-4 py-3 align-top"><span className={row.handelse === "DELETE" ? "text-destructive font-medium" : "font-medium"}>{loggHandelser[row.handelse] ?? row.handelse}</span></td>
            <td className="min-w-48 max-w-md break-words px-4 py-3 align-top"><span className="block text-xs text-muted-foreground">{loggTyper[row.tabell] ?? row.tabell}</span>{row.objekt_namn}</td>
            <td className="min-w-32 px-4 py-3 align-top">{row.enhet_namn ?? "Gemensamt"}</td>
            <td className="px-2 py-2 align-top"><Button variant="ghost" size="sm" onClick={() => setSelected(row)} aria-label={`Visa detaljer: ${row.objekt_namn}`}>Detaljer<ChevronRight className="ml-1 h-4 w-4" /></Button></td>
          </tr>)}</tbody></table>
        </div>}
        <div className="flex items-center justify-between gap-3"><p className="text-sm text-muted-foreground">{count > 0 ? `${filter.sida * LOGG_SIDSTORLEK + 1}–${Math.min((filter.sida + 1) * LOGG_SIDSTORLEK, count)} av ${count}` : "0 händelser"}</p><div className="flex gap-2"><Button variant="outline" size="icon" aria-label="Föregående sida" disabled={filter.sida === 0 || result.isFetching} onClick={() => setFilter((f) => ({ ...f, sida: f.sida - 1 }))}><ChevronLeft className="h-4 w-4" /></Button><Button variant="outline" size="icon" aria-label="Nästa sida" disabled={(filter.sida + 1) * LOGG_SIDSTORLEK >= count || result.isFetching} onClick={() => setFilter((f) => ({ ...f, sida: f.sida + 1 }))}><ChevronRight className="h-4 w-4" /></Button></div></div>
      </div>
    </PageContent>
    <Dialog open={!!selected} onOpenChange={(open) => { if (!open) setSelected(null); }}><DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-4xl"><DialogHeader><DialogTitle>{selected ? `${loggHandelser[selected.handelse]}: ${selected.objekt_namn}` : "Händelse"}</DialogTitle><DialogDescription>{selected && `${tid(selected.tid)} · ${selected.actor_namn ?? "System / automatisk ändring"} · ${selected.enhet_namn ?? "Gemensamt"}`}</DialogDescription></DialogHeader>{selected && <Suspense fallback={<p>Läser detaljer…</p>}><LoggDetaljer row={selected} /></Suspense>}</DialogContent></Dialog>
  </>;
}
function LoggDetaljer({ row }: { row: LoggRad }) {
  const { data } = useSuspenseQuery(loggDetaljOptions(row.id));
  const fields = andradeLoggFalt(data.fore, data.efter);
  return <div className="space-y-4">
    {data.visa_som_id && <p className="text-sm">Visa som: <strong>{data.visa_som_namn ?? data.visa_som_id}</strong> (visningsläge). Ändringen gjordes av {data.actor_namn ?? data.actor_id}.</p>}
    <div className="overflow-x-auto"><table className="w-full table-fixed text-left text-sm"><thead><tr className="border-b border-border"><th className="w-1/4 py-2 pr-3">Uppgift</th><th className="w-3/8 p-2">Före</th><th className="w-3/8 p-2">Efter</th></tr></thead><tbody className="divide-y divide-border">{fields.map((key) => <tr key={key}><th className="break-words py-3 pr-3 align-top font-medium">{faltNamn[key] ?? key.replaceAll("_", " ")}</th><td className="whitespace-pre-wrap break-words p-2 align-top">{visningsVarde(data.fore?.[key], key, data)}</td><td className="whitespace-pre-wrap break-words p-2 align-top">{visningsVarde(data.efter?.[key], key, data)}</td></tr>)}</tbody></table></div>
    <details className="border-t border-border pt-3 text-xs text-muted-foreground"><summary className="cursor-pointer">Identifierare</summary><dl className="mt-2 space-y-1 break-all"><div>Innehåll: {data.objekt_id}</div><div>Händelse: {data.id}</div><div>Sammanhängande ändringar: {data.transaktion}</div><div>Utförd av: {data.actor_id ?? "System"}</div></dl></details>
  </div>;
}