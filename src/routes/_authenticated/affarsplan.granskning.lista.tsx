import { EjInskickade } from "@/components/ej-inskickade";
import { EnhetTreeSelect } from "@/components/enhet-tree-select";
import { createFileRoute, Link, Navigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useMemo, useState } from "react";
import { formatDistanceToNow, differenceInCalendarDays } from "date-fns";
import { sv } from "date-fns/locale";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { usePermissions } from "@/hooks/use-permissions";
import {
  fetchVerksamhetsmal,
  fetchProfiler,
  fetchOrganisationsenheter,
  type Verksamhetsmal,
} from "@/lib/data";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  ArrowRight, Search, Clock, CheckCircle2, ChevronDown,
  Inbox, HourglassIcon, Archive, User as UserIcon,
  SlidersHorizontal, X, Building2, Trash2, UserRound,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAktivtAr, useVerksamhetsar } from "@/lib/verksamhetsar";
import { useAffarsplanAr } from "@/lib/affarsplan-ar";
import { useScope } from "@/lib/scope-context";
import { MalinnehallOversikt } from "@/components/malinnehall-oversikt";

function FilterChip({ aktiv, onClick, label }: { aktiv: boolean; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={aktiv}
      className={cn(
        "cursor-pointer rounded-full border px-3 py-1 text-xs font-semibold transition-colors",
        aktiv
          ? "border-brand-red bg-brand-red text-white"
          : "border-border bg-background text-muted-foreground hover:border-brand-red/40 hover:text-foreground",
      )}
    >
      {label}
    </button>
  );
}


export const Route = createFileRoute("/_authenticated/affarsplan/granskning/lista")({
  head: () => ({ meta: [
    { title: "Granska mål | Rodret Organisationen" },
    { name: "description", content: "Granska enheternas verksamhetsmål och följ återkoppling och beslut i Rodret." },
    { property: "og:title", content: "Granska mål | Rodret Organisationen" },
    { property: "og:description", content: "Granska enheternas verksamhetsmål och följ återkoppling och beslut i Rodret." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: GranskningPage,
});

type Bucket = "granska" | "kompletteringar" | "godkanda";
type KommRad = {
  id: string;
  mal_id: string;
  created_at: string;
  meddelande: string;
  forfattare_id: string | null;
  forfattare_namn: string | null;
  typ: string | null;
};

function GranskningPage() {
  const perm = usePermissions();
  const { user } = useAuth();
  const { loading: scopeLoading } = useScope();
  // Granskningskön gäller alltid hela Organisationen; den egna enhetsväljaren nedan avgränsar.
  const scopeLabel = "Hela organisationen";
  const [q, setQ] = useState("");
  const [aktivBucket, setAktivBucket] = useState<Bucket>("granska");
  const [baraMina, setBaraMina] = useState(false);
  const [enhetFilter, setEnhetFilter] = useState<string>("alla");
  const [chefFilter, setChefFilter] = useState<string>("alla");
  const [alderFilter, setAlderFilter] = useState<string>("alla");


  const aktivtAr = useAktivtAr();
  const [valtAr] = useAffarsplanAr(aktivtAr);
  const arLista = useVerksamhetsar();
  const arStangt = (arLista.data ?? []).find((v) => v.ar === valtAr)?.status === "stangt";
  const mal = useQuery({ queryKey: ["mal-lista"], queryFn: () => fetchVerksamhetsmal() });
  const profiler = useQuery({ queryKey: ["profiler"], queryFn: fetchProfiler });
  const enheter = useQuery({ queryKey: ["organisationsenhet"], queryFn: fetchOrganisationsenheter });
  const kommentarer = useQuery({
    queryKey: ["granskning-kommentarer"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("mal_kommentar")
        .select("id, mal_id, created_at, meddelande, forfattare_id, forfattare_namn, typ")
        .order("created_at", { ascending: false })
        .limit(1000);
      if (error) throw error;
      return (data ?? []) as KommRad[];
    },
  });

  if (perm.loading || scopeLoading) return <div className="p-8 text-sm text-muted-foreground">Laddar…</div>;
  if (!perm.isGranskare) return <Navigate to="/hem" />;

  const profilNamn = new Map((profiler.data ?? []).map((p) => [p.id, p.namn ?? p.epost ?? "Okänd"]));
  const enhetNamn = new Map((enheter.data ?? []).map((e) => [e.id, e.namn]));

  const senasteKommPerMal = new Map<string, KommRad>();
  for (const k of kommentarer.data ?? []) {
    if (!senasteKommPerMal.has(k.mal_id)) senasteKommPerMal.set(k.mal_id, k);
  }

  const alla = (mal.data ?? []).filter((m) => m.ar === valtAr);
  const currentUserId = user?.id ?? null;

  // Buckets
  const attGranska = alla.filter((m) => m.status === "inskickad");
  const kompletteringar = alla.filter((m) => m.status === "avvisad" || (m.status === "utkast" && !!m.avvisad_kommentar));
  const godkanda = alla.filter((m) => m.status === "godkand");

  // Sök + baraMina
  const matchQ = (m: Verksamhetsmal) => {
    if (!q.trim()) return true;
    const s = q.toLowerCase();
    return (
      m.titel.toLowerCase().includes(s) ||
      (enhetNamn.get(m.enhet_id) ?? "").toLowerCase().includes(s) ||
      (m.agare ?? "").toLowerCase().includes(s)
    );
  };
  const matchMina = (m: Verksamhetsmal) => {
    if (!baraMina || !currentUserId) return true;
    return m.granskad_av === currentUserId;
  };

  // Enhet + alla underenheter
  const barnMap = new Map<string, string[]>();
  for (const e of enheter.data ?? []) {
    const pid = e.parent_id ?? null;
    if (!pid) continue;
    barnMap.set(pid, [...(barnMap.get(pid) ?? []), e.id]);
  }
  const medUnder = (id: string): Set<string> => {
    const ut = new Set<string>();
    const stack = [id];
    while (stack.length) {
      const cur = stack.pop()!;
      if (ut.has(cur)) continue;
      ut.add(cur);
      for (const b of barnMap.get(cur) ?? []) stack.push(b);
    }
    return ut;
  };
  const enhetIds = enhetFilter === "alla" ? null : medUnder(enhetFilter);
  const matchEnhet = (m: Verksamhetsmal) => !enhetIds || enhetIds.has(m.enhet_id);

  const chefNamnFor = (m: Verksamhetsmal) =>
    m.agare || (m.skapad_av && profilNamn.get(m.skapad_av)) || "—";
  const matchChef = (m: Verksamhetsmal) =>
    chefFilter === "alla" || chefNamnFor(m) === chefFilter;

  const alderKol = aktivBucket === "granska" ? "inskickad_at" : "granskad_at";
  const dagarFor = (m: Verksamhetsmal) => {
    const d = m[alderKol];
    return d ? differenceInCalendarDays(new Date(), new Date(d)) : null;
  };
  const matchAlder = (m: Verksamhetsmal) => {
    if (alderFilter === "alla") return true;
    const d = dagarFor(m);
    if (d === null) return false;
    if (alderFilter === "over5") return d > 5;
    if (alderFilter === "over3") return d > 3;
    return d <= 3;
  };

  const aktiv =
    aktivBucket === "granska" ? attGranska
    : aktivBucket === "kompletteringar" ? kompletteringar
    : godkanda;

  const filtrerad = aktiv.filter(
    (m) => matchQ(m) && matchMina(m) && matchEnhet(m) && matchChef(m) && matchAlder(m),
  );

  const chefsLista = Array.from(new Set(aktiv.map(chefNamnFor).filter((c) => c !== "—"))).sort(
    (a, b) => a.localeCompare(b, "sv"),
  );
  const enheterMedMal = new Set(alla.map((m) => m.enhet_id));
  const enhetsLista = (enheter.data ?? []).filter((e) => {
    // visa enheter som har mål i kön, eller som är förälder till någon sådan
    const ids = medUnder(e.id);
    return Array.from(ids).some((id) => enheterMedMal.has(id));
  });

  const aktivaFilter =
    (enhetFilter !== "alla" ? 1 : 0) +
    (chefFilter !== "alla" ? 1 : 0) +
    (alderFilter !== "alla" ? 1 : 0) +
    (baraMina ? 1 : 0) +
    (q.trim() ? 1 : 0);
  const rensaFilter = () => {
    setEnhetFilter("alla");
    setChefFilter("alla");
    setAlderFilter("alla");
    setBaraMina(false);
    setQ("");
  };


  return (
    <div className="space-y-6">

      {arStangt && (
          <span className="text-xs text-muted-foreground">
            Året är stängt – målen visas bara för läsning och räknas inte som att göra.
          </span>
      )}

      <Minidashboard
        alla={alla.filter(matchEnhet)} att={attGranska.filter(matchEnhet).length} komp={kompletteringar.filter(matchEnhet).length} godk={godkanda.filter(matchEnhet).length}
        ar={valtAr} aktivBucket={aktivBucket} onBucketChange={setAktivBucket}
        enhetsval={<EnhetTreeSelect enheter={enhetsLista} value={enhetFilter} onChange={setEnhetFilter} allValue="alla" allLabel={scopeLabel} />}
      >
        {mal.isError ? <p role="alert" className="mt-6 text-sm">Målen kunde inte hämtas. Ladda om sidan och försök igen.</p> : mal.isPending ? <p role="status" className="mt-6 text-sm text-muted-foreground">Hämtar mål…</p> : (
          <MalinnehallOversikt
            mal={alla.filter(matchEnhet)} ar={valtAr} enhetNamn={enhetNamn}
            vy={enhetFilter === "alla" ? scopeLabel : enhetNamn.get(enhetFilter) ?? scopeLabel}
          />
        )}
      </Minidashboard>


      {/* Arbetsyta: filter och lista; status väljs i överblicken ovan. */}
      <section className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        <div className="space-y-4 p-5">
          <p className="text-sm text-muted-foreground">
            {aktivBucket === "granska" && "Mål som cheferna har skickat in. Öppna ett mål, läs igenom det och godkänn eller be om komplettering."}
            {aktivBucket === "kompletteringar" && "Mål ni har skickat tillbaka. De väntar på granskning igen när chefen har rättat och skickat in dem."}
            {aktivBucket === "godkanda" && "Mål som är godkända och ingår i årets verksamhetsplan."}
          </p>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex h-9 min-w-[220px] flex-1 items-center gap-2 rounded-md border border-border bg-background px-3">
              <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
              <Input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Sök mål, enhet eller chef…"
                className="h-8 border-0 bg-transparent p-0 shadow-none focus-visible:ring-0"
              />
            </div>
            <div className="w-48">
              <EnhetTreeSelect
                enheter={enhetsLista}
                value={enhetFilter}
                onChange={setEnhetFilter}
                allValue="alla"
                allLabel="Alla enheter"
              />
            </div>
            <div className="w-44">
              <Select value={chefFilter} onValueChange={setChefFilter}>
                <SelectTrigger className="h-9"><SelectValue placeholder="Alla chefer" /></SelectTrigger>
                <SelectContent className="max-h-80">
                  <SelectItem value="alla">Alla chefer</SelectItem>
                  {chefsLista.map((c) => (
                    <SelectItem key={c} value={c}>{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <FilterChip aktiv={baraMina} onClick={() => setBaraMina((v) => !v)} label="Bara mina" />
            <FilterChip
              aktiv={alderFilter === "over5"}
              onClick={() => setAlderFilter(alderFilter === "over5" ? "alla" : "over5")}
              label="Väntat över 5 dagar"
            />
            {aktivaFilter > 0 && (
              <Button type="button" size="sm" variant="ghost" className="h-8 text-xs" onClick={rensaFilter}>
                <X className="mr-1 h-3.5 w-3.5" /> Rensa
              </Button>
            )}
          </div>

          <div className="pt-2">
            <ArendeKo
              items={filtrerad}
              totalt={aktiv.length}
              bucket={aktivBucket}
              enhetNamn={enhetNamn}
              profilNamn={profilNamn}
              senasteKomm={senasteKommPerMal}
              currentUserId={currentUserId}
            />
          </div>
        </div>
      </section>

      {/* Stöd: AI-granskning och arkiv */}
      <section className="space-y-3 pt-2">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Stöd och arkiv</h3>
        <ArkivSektion mal={alla} enhetNamn={enhetNamn} profilNamn={profilNamn} />
      </section>

      <EjInskickade ar={valtAr} />
    </div>
  );
}

function aldsta(items: Verksamhetsmal[], kolumn: "inskickad_at" | "granskad_at"): string | null {
  const tider = items.map((m) => m[kolumn]).filter((x): x is string => !!x).sort();
  return tider[0] ?? null;
}

function BucketKort({
  aktiv, onClick, ikon, titel, undertitel, antal, ton, alder,
}: {
  aktiv: boolean;
  onClick: () => void;
  ikon: React.ReactNode;
  titel: string;
  undertitel: string;
  antal: number;
  ton: "warn" | "info" | "muted";
  alder: string | null;
}) {
  const toneClasses =
    ton === "warn" ? "text-amber-700 bg-amber-50"
    : ton === "info" ? "text-blue-700 bg-blue-50"
    : "text-muted-foreground bg-muted";
  const dagar = alder ? differenceInCalendarDays(new Date(), new Date(alder)) : null;
  const slaTon = dagar === null ? "muted" : dagar > 5 ? "red" : dagar > 3 ? "amber" : "green";
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "group relative overflow-hidden rounded-lg border p-4 text-left transition-all",
        aktiv
          ? "border-brand-red bg-brand-red/5 shadow-md ring-2 ring-brand-red/20"
          : "border-border bg-card hover:border-brand-red/40 hover:shadow-sm",
      )}
    >
      <div className="flex items-start gap-3">
        <div className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-md", toneClasses)}>
          {ikon}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-extrabold leading-none">{antal}</span>
            <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">st</span>
          </div>
          <div className="mt-1 font-sans text-sm font-bold text-foreground">{titel}</div>
          <div className="text-xs text-muted-foreground">{undertitel}</div>
          {alder && antal > 0 && (
            <div className={cn(
              "mt-1.5 inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-semibold",
              slaTon === "red" ? "bg-red-100 text-red-900"
              : slaTon === "amber" ? "bg-amber-100 text-amber-900"
              : slaTon === "green" ? "bg-emerald-100 text-emerald-900"
              : "bg-muted text-muted-foreground",
            )}>
              <Clock className="h-3 w-3" />
              Äldsta {formatDistanceToNow(new Date(alder), { locale: sv, addSuffix: false })}
            </div>
          )}
        </div>
      </div>
    </button>
  );
}

function ArendeKo({
  items, totalt, bucket, enhetNamn, profilNamn, senasteKomm, currentUserId,
}: {
  items: Verksamhetsmal[];
  totalt: number;
  bucket: Bucket;
  enhetNamn: Map<string, string>;
  profilNamn: Map<string, string>;
  senasteKomm: Map<string, KommRad>;
  currentUserId: string | null;
}) {
  const [grupperat, setGrupperat] = useState(true);
  const rubrik =
    bucket === "granska" ? "Att granska"
    : bucket === "kompletteringar" ? "Begärda kompletteringar"
    : "Godkända";

  // Sortera efter ålder – äldst först (mest bråttom)
  const alderKolumn = bucket === "granska" ? "inskickad_at" : "granskad_at";
  const sorted = useMemo(() =>
    [...items].sort((a, b) => (a[alderKolumn] ?? "").localeCompare(b[alderKolumn] ?? "")),
    [items, alderKolumn],
  );

  const grupper = useMemo(() => {
    const map = new Map<string, Verksamhetsmal[]>();
    for (const m of sorted) {
      const key = m.enhet_id ?? "utan";
      map.set(key, [...(map.get(key) ?? []), m]);
    }
    return Array.from(map.entries())
      .map(([id, rader]) => ({
        id,
        namn: enhetNamn.get(id) ?? "Utan enhet",
        rader,
        aldstaDatum: rader[0]?.[alderKolumn] ?? null,
      }))
      .sort((a, b) => (a.aldstaDatum ?? "").localeCompare(b.aldstaDatum ?? ""));
  }, [sorted, enhetNamn, alderKolumn]);

  const kolumnRubriker = (
    <div className="flex items-center gap-3 border-b border-border bg-muted/50 px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
      <div className="w-[52px] shrink-0">Ålder</div>
      <div className="min-w-0 flex-1">Mål</div>
      {!grupperat && <div className="hidden w-40 shrink-0 md:block">Enhet</div>}
      <div className="hidden w-36 shrink-0 lg:block">Chef</div>
      <div className="hidden w-32 shrink-0 text-right xl:block">Inkom</div>
      <div className="w-[92px] shrink-0 text-right">Åtgärd</div>
    </div>
  );

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-sans text-lg font-bold text-foreground">{rubrik}</h2>
        <div className="flex items-center gap-3">
          <span className="text-xs text-muted-foreground">
            Visar {sorted.length} av {totalt}
            {grupperat ? ` · ${grupper.length} enheter` : ""} · äldst först
          </span>
          <div className="flex overflow-hidden rounded-md border border-border">
            <button
              type="button"
              onClick={() => setGrupperat(true)}
              className={cn("px-2.5 py-1 text-xs font-semibold", grupperat ? "bg-brand-red text-white" : "bg-background text-muted-foreground hover:text-foreground")}
            >
              Per enhet
            </button>
            <button
              type="button"
              onClick={() => setGrupperat(false)}
              className={cn("px-2.5 py-1 text-xs font-semibold", !grupperat ? "bg-brand-red text-white" : "bg-background text-muted-foreground hover:text-foreground")}
            >
              En lista
            </button>
          </div>
        </div>
      </div>
      {sorted.length === 0 ? (
        <div className="rounded-md border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          {totalt === 0
            ? bucket === "granska" ? "Inga inskick väntar just nu. 🎉"
              : bucket === "kompletteringar" ? "Inga pågående kompletteringar."
              : "Inga godkända mål ännu."
            : "Inga ärenden matchar filtren."}
        </div>

      ) : grupperat ? (
        <div className="space-y-8">
          {grupper.map((g) => (
            <EnhetsGrupp
              key={g.id}
              enhetId={g.id}
              ar={g.rader[0]?.ar ?? new Date().getFullYear()}
              namn={g.namn}
              antal={g.rader.length}
              aldstaDatum={g.aldstaDatum}
              kolumnRubriker={kolumnRubriker}
            >
              {g.rader.map((m) => (
                <ArendeRad
                  key={m.id}
                  m={m}
                  bucket={bucket}
                  enhetNamn={enhetNamn}
                  profilNamn={profilNamn}
                  senasteKomm={senasteKomm.get(m.id) ?? null}
                  currentUserId={currentUserId}
                  doljEnhet
                />
              ))}
            </EnhetsGrupp>
          ))}
        </div>
      ) : (
        <div className="overflow-hidden rounded-md border border-border bg-card">
          {kolumnRubriker}
          <div className="divide-y divide-border">
            {sorted.map((m) => (
              <ArendeRad
                key={m.id}
                m={m}
                bucket={bucket}
                enhetNamn={enhetNamn}
                profilNamn={profilNamn}
                senasteKomm={senasteKomm.get(m.id) ?? null}
                currentUserId={currentUserId}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function EnhetsGrupp({
  namn, antal, aldstaDatum, kolumnRubriker, children, enhetId, ar,
}: {
  enhetId: string;
  ar: number;
  namn: string;
  antal: number;
  aldstaDatum: string | null;
  kolumnRubriker: React.ReactNode;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(true);
  const { setScope } = useScope();
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const arbete = useQuery({ queryKey: ["enhetsgranskning", enhetId, ar], queryFn: async () => { const { data, error } = await supabase.from("enhetsgranskning").select("*").eq("enhet_id", enhetId).eq("ar", ar).maybeSingle(); if (error) throw error; return data; } });
  const grupp = useQuery({ queryKey: ["granskargrupp"], queryFn: async () => { const { data, error } = await supabase.from("affarsplan_grupp").select("user_id"); if (error) throw error; return data ?? []; } });
  const profiler = useQuery({ queryKey: ["profiler"], queryFn: fetchProfiler });
  const jag = useQuery({ queryKey: ["jag-id"], queryFn: async () => (await supabase.auth.getUser()).data.user?.id ?? null });
  const granskare = (profiler.data ?? []).filter((p) => grupp.data?.some((g) => g.user_id === p.id));
  const ansvarig = arbete.data?.samordnare_id ?? null;
  const mitt = ansvarig != null && ansvarig === jag.data;
  async function valj(id: string) {
    setBusy(true);
    try {
      const d = arbete.data;
      const p = (d?.perspektiv ?? {}) as Record<string, unknown>;
      const persp = { affarsplan: String(p["affarsplan"] ?? ""), hallbarhet: String(p["hallbarhet"] ?? ""), uppfoljning: String(p["uppfoljning"] ?? "") };
      const { error } = await supabase.rpc("spara_enhetsbedomning", { _enhet: enhetId, _ar: ar, _anteckning: d?.anteckning ?? "", _utkast: d?.utkast ?? "", _status: d?.arbetsstatus ?? "ej_paborjad", _perspektiv: persp, ...(id !== "ingen" ? { _samordnare: id } : {}), ...(d?.updated_at ? { _version: d.updated_at } : {}) });
      if (error) throw error;
      await qc.invalidateQueries({ queryKey: ["enhetsgranskning", enhetId, ar] });
      toast.success(id === jag.data ? "Du är nu huvudansvarig för enheten" : "Huvudansvarig är vald");
    } catch (e) { toast.error("Kunde inte välja huvudansvarig", { description: String((e as { message?: string }).message ?? e) }); }
    finally { setBusy(false); }
  }
  const dagar = aldstaDatum ? differenceInCalendarDays(new Date(), new Date(aldstaDatum)) : null;
  const slaData = sla(dagar);

  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <div className={cn("overflow-hidden rounded-xl border bg-card shadow-md transition-shadow hover:shadow-lg", mitt ? "border-primary/40 ring-1 ring-primary/20" : "border-border")}>
        <div className="relative border-b border-border bg-gradient-to-r from-muted/70 to-card px-5 py-5 sm:px-7">
          <span aria-hidden className="absolute inset-y-0 left-0 w-1.5 bg-primary" />
          <CollapsibleTrigger asChild>
            <button type="button" className="flex w-full items-center gap-4 text-left">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm"><Building2 className="h-5 w-5" /></span>
              <span className="min-w-0 flex-1"><span className="block text-xs font-semibold uppercase tracking-wider text-primary">Enhet</span><span className="mt-1 block truncate text-xl font-bold text-foreground">{namn}</span></span>
              <Badge variant="outline" className="shrink-0 rounded-full bg-card px-3 py-1">{antal} mål</Badge>
              {aldstaDatum && (
                <span className={cn("hidden shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-bold sm:inline-flex", slaData.klass)}>
                  <Clock className="h-3 w-3" />
                  Äldsta {slaData.etikett}
                </span>
              )}
              <ChevronDown className={cn("h-5 w-5 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} />
            </button>
          </CollapsibleTrigger>
          <div className="mt-5 flex flex-wrap items-center gap-3 rounded-lg border border-border bg-card px-4 py-3">
            <UserRound className="h-4 w-4 shrink-0 text-brand-teal" /><span className="text-sm font-semibold">Huvudansvarig för enheten</span>
            <Select disabled={busy || arbete.isPending} value={ansvarig ?? "ingen"} onValueChange={(v) => void valj(v)}><SelectTrigger aria-label={`Huvudansvarig för ${namn}`} className="h-9 w-full bg-card sm:w-60"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="ingen">Ingen vald</SelectItem>{granskare.map((g) => <SelectItem key={g.id} value={g.id}>{g.namn ?? "Målgranskare"}</SelectItem>)}</SelectContent></Select>
            {!mitt && jag.data && granskare.some((g) => g.id === jag.data) && <Button size="sm" variant="outline" className="border-brand-teal text-brand-teal" disabled={busy} onClick={() => void valj(jag.data!)}>Jag tar denna enhet</Button>}
            {mitt && <Badge className="rounded-full bg-brand-teal text-primary-foreground hover:bg-brand-teal">Din enhet att granska</Badge>}
            <Button size="sm" className="ml-auto" asChild><Link to="/affarsplan/granskning/enhet/$enhetId" params={{ enhetId }} search={{ ar }} onClick={() => setScope({ mode: "enhet", enhetId })}>Granska enhetens helhet<ArrowRight className="ml-2 h-4 w-4" /></Link></Button>
          </div>
        </div>
        <CollapsibleContent>

          {kolumnRubriker}
          <div className="divide-y divide-border">{children}</div>
        </CollapsibleContent>
      </div>
    </Collapsible>
  );
}


function sla(dagar: number | null): { klass: string; etikett: string } {
  if (dagar === null) return { klass: "bg-muted text-muted-foreground", etikett: "—" };
  if (dagar > 5) return { klass: "bg-red-100 text-red-900 border-red-300", etikett: `${dagar} d` };
  if (dagar > 3) return { klass: "bg-amber-100 text-amber-900 border-amber-300", etikett: `${dagar} d` };
  if (dagar === 0) return { klass: "bg-emerald-100 text-emerald-900 border-emerald-300", etikett: "Idag" };
  return { klass: "bg-emerald-100 text-emerald-900 border-emerald-300", etikett: `${dagar} d` };
}

function ArendeRad({
  m, bucket, enhetNamn, profilNamn, doljEnhet,
}: {
  m: Verksamhetsmal;
  bucket: Bucket;
  enhetNamn: Map<string, string>;
  profilNamn: Map<string, string>;
  senasteKomm: KommRad | null;
  currentUserId: string | null;
  doljEnhet?: boolean;
}) {
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const alderKallDatum = bucket === "granska" ? m.inskickad_at : m.granskad_at;
  const dagar = alderKallDatum ? differenceInCalendarDays(new Date(), new Date(alderKallDatum)) : null;
  const slaData = sla(dagar);

  const enhet = m.enhet_id ? enhetNamn.get(m.enhet_id) : null;
  const chef = m.agare || (m.skapad_av && profilNamn.get(m.skapad_av)) || "—";

  const radera = async () => {
    setBusy(true);
    const { error } = await supabase.from("verksamhetsmal").delete().eq("id", m.id);
    setBusy(false);
    if (error) {
      toast.error("Kunde inte radera målet: " + error.message);
      return;
    }
    toast.success("Målet är raderat");
    void queryClient.invalidateQueries({ queryKey: ["mal-lista"] });
  };

  return (
    <div className="group flex items-center gap-3 px-3 py-2 transition-colors hover:bg-muted/40">
      <Link
        to="/affarsplan/granskning/$malId"
        params={{ malId: m.id }}
        className="flex min-w-0 flex-1 items-center gap-3"
      >
        {/* Ålder-chip */}
        <div className={cn(
          "flex h-8 shrink-0 items-center gap-1 rounded border px-2 text-[11px] font-bold",
          slaData.klass,
        )}>
          <Clock className="h-3 w-3" />
          {slaData.etikett}
        </div>

        {/* Titel */}
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold text-foreground">{m.titel}</div>
        </div>

        {/* Enhet */}
        {!doljEnhet && (
          <div className="hidden min-w-0 w-40 shrink-0 truncate text-xs text-muted-foreground md:block">
            {enhet ?? "—"}
          </div>
        )}

        {/* Chef */}
        <div className="hidden min-w-0 w-36 shrink-0 truncate text-xs text-muted-foreground lg:block">
          {chef}
        </div>

        {/* Tid */}
        <div className="hidden w-32 shrink-0 truncate text-right text-xs text-muted-foreground xl:block">
          {alderKallDatum && formatDistanceToNow(new Date(alderKallDatum), { addSuffix: true, locale: sv })}
        </div>

        {/* Granska */}
        <div className="ml-1 inline-flex shrink-0 items-center gap-1 rounded-md bg-brand-red px-3 py-1.5 text-xs font-bold text-white shadow-sm group-hover:bg-brand-red/90">
          Granska
          <ArrowRight className="h-3.5 w-3.5" />
        </div>
      </Link>

      {/* Radera */}
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Radera målet"
            title="Radera målet"
            className="h-8 w-8 shrink-0 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Vill du verkligen radera målet?</AlertDialogTitle>
            <AlertDialogDescription>
              ”{m.titel}” tas bort permanent, tillsammans med aktiviteter, mått och kommentarer. Det går inte att ångra.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Nej, behåll</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => { e.preventDefault(); void radera(); }}
              disabled={busy}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {busy ? "Raderar…" : "Ja, radera"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}




function ArkivSektion({
  mal, enhetNamn, profilNamn,
}: {
  mal: Verksamhetsmal[];
  enhetNamn: Map<string, string>;
  profilNamn: Map<string, string>;
}) {
  const [open, setOpen] = useState(false);
  const utkast = mal.filter((m) => m.status === "utkast");

  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <Card>
        <CollapsibleTrigger asChild>
          <button type="button" className="flex w-full items-center gap-3 p-4 text-left">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
              <Archive className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="font-sans text-sm font-bold text-foreground">Arkiv</div>
              <div className="text-xs text-muted-foreground">
                {utkast.length} utkast hos chefer
              </div>
            </div>
            <ChevronDown className={cn("h-4 w-4 text-muted-foreground transition-transform", open && "rotate-180")} />
          </button>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <div className="space-y-4 border-t border-border p-4">
            <ArkivGrupp titel="Utkast hos chefer" ikon={<Clock className="h-4 w-4 text-muted-foreground" />} items={utkast} enhetNamn={enhetNamn} profilNamn={profilNamn} tomText="Inga utkast." />
          </div>
        </CollapsibleContent>
      </Card>
    </Collapsible>
  );
}

function ArkivGrupp({
  titel, ikon, items, enhetNamn, profilNamn, tomText,
}: {
  titel: string;
  ikon: React.ReactNode;
  items: Verksamhetsmal[];
  enhetNamn: Map<string, string>;
  profilNamn: Map<string, string>;
  tomText: string;
}) {
  return (
    <div>
      <div className="mb-2 flex items-center gap-2 text-xs font-sans font-semibold uppercase tracking-wide text-muted-foreground">
        {ikon}
        {titel} <Badge variant="outline">{items.length}</Badge>
      </div>
      {items.length === 0 ? (
        <div className="rounded border border-dashed border-border p-3 text-center text-xs text-muted-foreground">{tomText}</div>
      ) : (
        <div className="grid grid-cols-1 gap-1.5 md:grid-cols-2">
          {items.slice(0, 20).map((m) => (
            <Link
              key={m.id}
              to="/affarsplan/granskning/$malId"
              params={{ malId: m.id }}
              className="flex items-center justify-between gap-2 rounded border border-border bg-background px-3 py-2 text-xs hover:border-brand-red/40"
            >
              <div className="min-w-0 flex-1">
                <div className="truncate font-semibold text-foreground">{m.titel}</div>
                <div className="truncate text-muted-foreground">
                  {(m.enhet_id && enhetNamn.get(m.enhet_id)) || "—"} · {m.agare || (m.skapad_av && profilNamn.get(m.skapad_av)) || "—"}
                </div>
              </div>
              <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            </Link>
          ))}
          {items.length > 20 && (
            <div className="text-xs italic text-muted-foreground">…och {items.length - 20} till</div>
          )}
        </div>
      )}
    </div>
  );
}

function Minidashboard({ alla, att, komp, godk, ar, aktivBucket, onBucketChange, enhetsval, children }: { alla: Verksamhetsmal[]; att: number; komp: number; godk: number; ar: number; aktivBucket: Bucket; onBucketChange: (bucket: Bucket) => void; enhetsval: React.ReactNode; children: React.ReactNode }) {
  const totalt = alla.length;
  const utkast = Math.max(0, totalt - att - komp - godk);
  const andel = totalt ? Math.round((godk / totalt) * 100) : 0;
  const enheterMed = new Set(alla.map((m) => m.enhet_id)).size;
  const enheterKlara = new Set(alla.map((m) => m.enhet_id)).size ? Array.from(new Set(alla.map((m) => m.enhet_id))).filter((id) => alla.filter((m) => m.enhet_id === id).every((m) => m.status === "godkand")).length : 0;
  const kort = [
    { n: att, t: "Väntar på granskning", klass: "text-primary", bucket: "granska" },
    { n: komp, t: "Hos chefen för komplettering", klass: "text-foreground", bucket: "kompletteringar" },
    { n: godk, t: "Godkända", klass: "text-brand-teal", bucket: "godkanda" },
    { n: utkast, t: "Ej inskickade ännu", klass: "text-muted-foreground", bucket: null },
  ] as const;
  return (
    <section aria-label="Läget i granskningen" className="relative overflow-hidden rounded-lg border border-border bg-card p-5 shadow-sm sm:p-7">
      <span aria-hidden className="absolute inset-y-0 left-0 w-1.5 bg-primary" />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="text-xs font-semibold uppercase tracking-wider text-primary">Läget {ar}</p><h2 className="mt-1 text-2xl font-bold">{andel}% av målen är godkända</h2><p className="mt-1 text-sm text-muted-foreground">{totalt} registrerade mål hos {enheterMed} enheter · {enheterKlara} enheter har alla mål godkända</p></div>
        <div className="w-full sm:w-64">{enhetsval}</div>
      </div>
      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {kort.map((k) => k.bucket ? (
          <Button key={k.t} type="button" variant="ghost" aria-pressed={aktivBucket === k.bucket} onClick={() => onBucketChange(k.bucket)} className={cn("h-auto min-w-0 flex-col items-start gap-1 whitespace-normal rounded-lg border bg-muted/50 p-4 text-left", aktivBucket === k.bucket ? "border-primary" : "border-transparent")}>
            <span className={cn("text-3xl font-bold tabular-nums", k.klass)}>{k.n}</span>
            <span className="text-sm font-medium">{k.t}</span>
          </Button>
        ) : (
          <div key={k.t} className="rounded-lg border border-transparent bg-muted/50 p-4"><span className={cn("block text-3xl font-bold tabular-nums", k.klass)}>{k.n}</span><span className="mt-1 block text-sm font-medium">{k.t}</span></div>
        ))}
      </div>
      {children}
    </section>
  );
}
