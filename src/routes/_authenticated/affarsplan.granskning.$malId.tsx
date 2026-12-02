import { MalAndringar } from "@/components/mal-andringar";
import { MalDialogSpalt } from "@/components/mal-dialog-spalt";
import { HallbarhetsPerspektiv } from "@/components/hallbarhetsperspektiv";
import { createFileRoute, Link, Navigate, useNavigate } from "@tanstack/react-router";
import { Stycken } from "@/components/stycken";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { formatDistanceToNow } from "date-fns";
import { sv } from "date-fns/locale";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { usePermissions } from "@/hooks/use-permissions";
import {
  fetchVerksamhetsmalById,
  fetchVerksamhetsmal,
  fetchMattForMal,
  fetchAktiviteterForMal,
  fetchAffarsplansmal,
  fetchMalomraden,
  fetchEnheter,
  fetchAvdelningar,
  fetchProfiler,
  MAL_STATUS_LABEL,
  type MalStatus,
} from "@/lib/data";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { RichText } from "@/components/rik-text";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import {
  ArrowLeft, Send, CheckCircle2, XCircle, Clock,
  Target, Gauge, ListChecks, User, Building2, Layers, Compass, RefreshCw, MessageSquare,
} from "lucide-react";
import { AiGranskningPanel } from "@/components/ai-granskning-panel";
import { GranskningTidslinje } from "@/components/granskning-tidslinje";
import { GranskningJamforelse } from "@/components/granskning-jamforelse";
import { useScope } from "@/lib/scope-context";

export const Route = createFileRoute("/_authenticated/affarsplan/granskning/$malId")({
  head: () => ({ meta: [
    { title: "Granska verksamhetsmål | Rodret Organisationen" },
    { name: "description", content: "Läs verksamhetsmålets underlag, ge återkoppling och fatta granskningsbeslut." },
    { property: "og:title", content: "Granska verksamhetsmål | Rodret Organisationen" },
    { property: "og:description", content: "Läs verksamhetsmålets underlag, ge återkoppling och fatta granskningsbeslut." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: GranskaMal,
});

function GranskaMal() {
  const { malId } = Route.useParams();
  const perm = usePermissions();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { setScope } = useScope();
  const qc = useQueryClient();

  const mal = useQuery({ queryKey: ["mal", malId], queryFn: () => fetchVerksamhetsmalById(malId) });
  const matt = useQuery({ queryKey: ["matt", malId], queryFn: () => fetchMattForMal(malId) });
  const aktiv = useQuery({ queryKey: ["aktivitet", malId], queryFn: () => fetchAktiviteterForMal(malId) });
  const affars = useQuery({
    queryKey: ["affars", mal.data?.ar ?? 2026],
    queryFn: () => fetchAffarsplansmal(mal.data?.ar ?? 2026),
    enabled: !!mal.data,
  });
  const omraden = useQuery({
    queryKey: ["malomrade", mal.data?.ar ?? 2026],
    queryFn: () => fetchMalomraden(mal.data?.ar ?? 2026),
    enabled: !!mal.data,
  });
  const enheter = useQuery({ queryKey: ["enhet"], queryFn: fetchEnheter });
  const avdelningar = useQuery({ queryKey: ["avdelning"], queryFn: fetchAvdelningar });
  const profiler = useQuery({ queryKey: ["profiler"], queryFn: fetchProfiler });
  const andraMal = useQuery({ queryKey: ["mal-lista"], queryFn: () => fetchVerksamhetsmal() });

  if (perm.loading) return <div className="p-8 text-sm text-muted-foreground">Laddar…</div>;
  if (!perm.isGranskare) return <Navigate to="/hem" />;
  if (mal.isLoading) return <div className="p-8 text-sm text-muted-foreground">Laddar mål…</div>;
  if (!mal.data) {
    return (
      <div className="p-8">
        <p className="text-muted-foreground">Målet finns inte.</p>
        <Link to="/affarsplan/granskning/lista" className="text-sm text-brand-red underline">
          Tillbaka till granskning
        </Link>
      </div>
    );
  }

  const m = mal.data;
  const enhet = enheter.data?.find((e) => e.id === m.enhet_id);
  const avd = avdelningar.data?.find((a) => a.id === enhet?.avdelning_id);
  const ap = affars.data?.find((a) => a.id === m.affarsplansmal_id);
  const omrade = ap ? omraden.data?.find((o) => o.id === ap.malomrade_id) : null;
  const skaparNamn =
    (m.skapad_av && profiler.data?.find((p) => p.id === m.skapad_av)?.namn) ||
    profiler.data?.find((p) => p.id === m.skapad_av)?.epost || m.agare || "Okänd";

  const invalidera = () => {
    qc.invalidateQueries({ queryKey: ["mal", malId] });
    qc.invalidateQueries({ queryKey: ["mal-lista"] });
    qc.invalidateQueries({ queryKey: ["kommentarer", malId] });
    qc.invalidateQueries({ queryKey: ["granskning-nya-kommentarer"] });
  };

  const enhetText = enhet ? `${avd?.namn ? avd.namn + " · " : ""}${enhet.namn}` : "—";
  const antalMatt = matt.data?.length ?? 0;
  const antalAkt = aktiv.data?.length ?? 0;
  const enhetsmal = (andraMal.data ?? []).filter((v) => v.enhet_id === m.enhet_id && v.ar === m.ar && (v.status === "inskickad" || v.id === m.id)).sort((a,b) => a.titel.localeCompare(b.titel,"sv"));
  const position = enhetsmal.findIndex((v) => v.id === m.id);
  const foregaende = enhetsmal[position - 1];
  const nasta = enhetsmal[position + 1];

  const accent = omrade?.farg ?? "#c8102e";

  return (
    <div>
      <nav aria-label="Enhetens granskning" className="mb-4 flex flex-wrap items-center gap-3">
        <Button variant="outline" asChild><Link to="/affarsplan/granskning/enhet/$enhetId" params={{ enhetId: m.enhet_id }} search={{ ar: m.ar }} onClick={() => setScope({ mode: "enhet", enhetId: m.enhet_id })}>Enhetens helhet</Link></Button>
        {foregaende && <Button variant="outline" asChild><Link to="/affarsplan/granskning/$malId" params={{ malId: foregaende.id }}><ArrowLeft className="mr-2 h-4 w-4" />Föregående mål</Link></Button>}
        {nasta && <Button variant="outline" asChild><Link to="/affarsplan/granskning/$malId" params={{ malId: nasta.id }}>Nästa mål<Send className="ml-2 h-4 w-4" /></Link></Button>}
        <span className="text-sm text-muted-foreground">{enhetsmal.filter((v) => v.status === "inskickad").length} mål kvar att granska på enheten</span>
      </nav>
      {/* ── Topprad ─────────────────────────────────────────────────── */}
      <div
        className="mb-5 overflow-hidden rounded-2xl border border-border/60 bg-gradient-to-r from-brand-red/[0.06] via-card to-card shadow-sm"
        style={{ borderLeft: `5px solid ${accent}` }}
      >
        <div className="flex flex-wrap items-center gap-3 px-5 py-4">
          <Button variant="ghost" size="sm" asChild className="-ml-2 shrink-0">
            <Link to="/affarsplan/granskning/lista">
              <ArrowLeft className="mr-1.5 h-4 w-4" />
              Granskningskön
            </Link>
          </Button>
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-sans font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              Verksamhetsmål · {m.ar}
            </div>
            <h2 className="truncate font-sans text-2xl font-extrabold leading-tight text-foreground">
              {m.titel}
            </h2>
          </div>
          <StatusPill status={m.status} />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        {/* ── Vänster: målet ───────────────────────────────────────── */}
        <div className="min-w-0 space-y-4">
          <MalAndringar malId={m.id} inskickadAt={m.inskickad_at} granskadAt={m.granskad_at} />
          <GranskningJamforelse malId={m.id} />
          <Card className="overflow-hidden rounded-2xl border-border/60 shadow-sm">
            <CardContent className="space-y-4 pt-6">
              <div className="text-[11px] font-sans font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                Beskrivning av målet
              </div>
              {m.beskrivning ? (
                <Stycken className="font-serif text-[15px] leading-relaxed" text={m.beskrivning} />
              ) : (
                <p className="rounded-lg border border-dashed border-border bg-muted/20 p-4 font-serif text-sm italic text-muted-foreground">
                  Ingen beskrivning angiven.
                </p>
              )}

              <div className="flex flex-wrap gap-2">
                <MetaChip ikon={Building2} value={enhetText} />
                <MetaChip ikon={User} value={m.agare || skaparNamn} />
                <MetaChip
                  ikon={Clock}
                  value={m.inskickad_at
                    ? `Inskickat ${formatDistanceToNow(new Date(m.inskickad_at), { addSuffix: true, locale: sv })}`
                    : "Inte inskickat"}
                />
              </div>

              {/* Röd tråd — kompakt */}
              <div className="rounded-xl border border-border/60 bg-muted/30 p-3.5">
                <div className="mb-2.5 flex items-center gap-1.5 text-[11px] font-sans font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                  <Compass className="h-3.5 w-3.5 text-brand-red" /> Kopplat till affärsplanen
                </div>
                {ap ? (
                  <div className="space-y-2">
                    {omrade && (
                      <div className="flex items-center gap-2 font-sans text-xs font-semibold">
                        <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: accent }} />
                        <span className="text-muted-foreground">Målområde:</span>
                        <span>{omrade.titel}</span>
                      </div>
                    )}
                    <div className="overflow-hidden rounded-lg border border-border/60 bg-card shadow-sm">
                      <div className="border-l-4 border-primary px-4 py-3">
                        <div className="mb-1 font-sans text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                          Affärsmål
                        </div>
                        <p className="font-sans text-sm font-semibold leading-relaxed">{ap.titel}</p>
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 font-serif text-sm text-amber-900">
                    <strong>Obs:</strong> målet är inte kopplat till något affärsmål — bör åtgärdas före godkännande.
                  </p>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Allt synligt på samma sida */}
          <Sektion ikon={Gauge} titel="Nyckeltal" antal={antalMatt}>
            {antalMatt > 0 ? (
              <ul className="divide-y divide-border/60 overflow-hidden rounded-xl border border-border/60 bg-card shadow-sm">
                {(matt.data ?? []).map((mv) => (
                  <li key={mv.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 transition-colors hover:bg-muted/30">
                    <span className="font-sans text-sm font-semibold">{mv.namn}</span>
                    <span className="ml-auto text-xs text-muted-foreground">
                      {mv.malvarde !== null && mv.malvarde !== undefined && (
                        <>Målvärde <strong className="text-foreground">{mv.malvarde}</strong> </>
                      )}
                      {mv.enhet_text}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <TomRuta text="Inga nyckeltal registrerade ännu." />
            )}
          </Sektion>

          <Sektion ikon={ListChecks} titel="Aktiviteter" antal={antalAkt}>
            {antalAkt > 0 ? (
              <ul className="divide-y divide-border/60 overflow-hidden rounded-xl border border-border/60 bg-card shadow-sm">
                {(aktiv.data ?? []).map((a) => (
                  <li key={a.id} className="px-4 py-3 transition-colors hover:bg-muted/30">
                    <div className="flex flex-wrap items-center gap-x-4">
                      <span className="font-sans text-sm font-semibold">{a.titel}</span>
                      <span className="ml-auto text-xs text-muted-foreground">
                        {[a.ansvarig, a.deadline].filter(Boolean).join(" · ")}
                      </span>
                    </div>
                    {a.beskrivning && (
                      <Stycken className="mt-1 font-serif text-xs text-muted-foreground" text={a.beskrivning} />
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <TomRuta text="Inga aktiviteter registrerade ännu." />
            )}
          </Sektion>

          <HallbarhetsPerspektiv mal={m} kanRedigera={false} />
          <Sektion ikon={Clock} titel="Handläggning">
            <GranskningTidslinje
              malId={m.id}
              inskickadAt={m.inskickad_at}
              granskadAt={m.granskad_at}
              status={m.status}
              avvisadKommentar={m.avvisad_kommentar}
            />
          </Sektion>
        <section className="space-y-4">
          <GranskningsPanel
            malId={m.id}
            version={m.updated_at}
            status={m.status}
            skapadAv={m.skapad_av}
            avvisadKommentar={m.avvisad_kommentar}
            currentUserId={user?.id ?? null}
            isAdmin={perm.isAdmin}
            onDone={invalidera}
            onApproved={() => {
              if (nasta) return navigate({ to: "/affarsplan/granskning/$malId", params: { malId: nasta.id } });
              setScope({ mode: "enhet", enhetId: m.enhet_id });
              return navigate({ to: "/affarsplan/granskning/enhet/$enhetId", params: { enhetId: m.enhet_id }, search: { ar: m.ar } });
            }}
          />

          <AiGranskningPanel
              malId={m.id}
              onSent={invalidera}
              titel={m.titel}
              beskrivning={m.beskrivning}
              agare={m.agare}
              enhet={enhet ? `${avd?.namn ? avd.namn + " · " : ""}${enhet.namn}` : null}
              malomrade={omrade ? { titel: omrade.titel, beskrivning: omrade.beskrivning } : null}
              affarsmal={ap ? { titel: ap.titel, beskrivning: ap.beskrivning } : null}
              matt={(matt.data ?? []).map((mv) => ({ namn: mv.namn, enhet_text: mv.enhet_text ?? null, malvarde: mv.malvarde ?? null }))}
              aktiviteter={(aktiv.data ?? []).map((a) => ({ titel: a.titel, beskrivning: a.beskrivning ?? null, ansvarig: a.ansvarig ?? null, deadline: a.deadline ?? null }))}
          />

        </section>
        </div>
        <MalDialogSpalt malId={malId} motpart={skaparNamn} />
      </div>
    </div>
  );
}

/* ── Små byggstenar ────────────────────────────────────────────────── */

function Sektion({
  ikon: Ikon, titel, antal, children,
}: {
  ikon: typeof Clock;
  titel: string;
  antal?: number;
  children: React.ReactNode;
}) {
  return (
    <section>
      <div className="mb-2 flex items-center gap-2">
        <Ikon className="h-4 w-4 text-brand-red" />
        <h3 className="font-sans text-sm font-bold uppercase tracking-[0.12em] text-foreground">
          {titel}
        </h3>
        {antal !== undefined && (
          <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold tabular-nums text-muted-foreground">
            {antal}
          </span>
        )}
        <div className="ml-2 h-px flex-1 bg-border/70" />
      </div>
      {children}
    </section>
  );
}

function TomRuta({ text }: { text: string }) {

  return (
    <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border/70 bg-muted/20 p-8 text-center">
      <Compass className="h-6 w-6 text-muted-foreground/40" />
      <p className="font-serif text-sm italic text-muted-foreground">{text}</p>
    </div>
  );
}

function MetaChip({ ikon: Ikon, value }: { ikon: typeof Clock; value: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-muted/40 px-2.5 py-1 text-xs text-muted-foreground">
      <Ikon className="h-3.5 w-3.5 shrink-0 text-muted-foreground/70" />
      <span className="font-sans">{value}</span>
    </span>
  );
}


/* ── Statuspill ────────────────────────────────────────────────────── */

function StatusPill({ status }: { status: MalStatus }) {
  const map: Record<MalStatus, { cls: string; ikon: typeof Clock }> = {
    utkast: { cls: "bg-muted text-muted-foreground", ikon: Clock },
    inskickad: { cls: "bg-amber-100 text-amber-900 border-amber-300", ikon: Send },
    godkand: { cls: "bg-emerald-100 text-emerald-900 border-emerald-300", ikon: CheckCircle2 },
    avvisad: { cls: "bg-red-100 text-red-900 border-red-300", ikon: XCircle },
  };
  const { cls, ikon: Ikon } = map[status];
  return (
    <Badge className={`border ${cls}`}>
      <Ikon className="mr-1 h-3 w-3" />
      {MAL_STATUS_LABEL[status]}
    </Badge>
  );
}

function MetaRad({
  ikon: Ikon, label, value,
}: {
  ikon: typeof Clock;
  label: string;
  value: string;
}) {
  return (
    <div>
      <dt className="flex items-center gap-1.5 text-[11px] font-sans font-semibold uppercase tracking-wide text-muted-foreground">
        <Ikon className="h-3 w-3" /> {label}
      </dt>
      <dd className="mt-0.5 font-serif text-sm">{value}</dd>
    </div>
  );
}

/* ── Beslutspanel ──────────────────────────────────────────────────── */

function GranskningsPanel({
  malId, version, status, skapadAv, avvisadKommentar, currentUserId, isAdmin, onDone, onApproved,
}: {
  malId: string;
  version: string;
  status: MalStatus;
  skapadAv: string | null;
  avvisadKommentar: string | null;
  currentUserId: string | null;
  isAdmin: boolean;
  onDone: () => void;
  onApproved: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<null | "avvisa" | "komplettera">(null);
  const [motivering, setMotivering] = useState("");
  const isOwner = skapadAv === currentUserId && !isAdmin;

  const godkann = async () => {
    setBusy(true);
    const { error } = await supabase
      .from("verksamhetsmal")
      .update({ status: "godkand", granskad_at: new Date().toISOString(), granskad_av: currentUserId })
      .eq("id", malId).eq("updated_at", version).select("id").single();
    if (!error && currentUserId) {
      await supabase.from("mal_kommentar").insert({
        mal_id: malId, forfattare_id: currentUserId, typ: "godkand",
        meddelande: "Målet godkändes och publiceras skarpt.",
      });
    }
    setBusy(false);
    if (error) return toast.error("Kunde inte godkänna", { description: error.message });
    toast.success("Målet är godkänt");
    onDone();
    onApproved();
  };

  const avvisa = async () => {
    if (!motivering.trim()) return toast.error("Skriv en motivering till chefen");
    setBusy(true);
    const { error } = await supabase
      .from("verksamhetsmal")
      .update({
        status: "avvisad", granskad_at: new Date().toISOString(),
        granskad_av: currentUserId, avvisad_kommentar: motivering.trim(),
      })
      .eq("id", malId);
    if (!error && currentUserId) {
      await supabase.from("mal_kommentar").insert({
        mal_id: malId, forfattare_id: currentUserId, typ: "avvisad",
        meddelande: motivering.trim(),
      });
    }
    setBusy(false);
    if (error) return toast.error("Kunde inte avvisa", { description: error.message });
    toast.success("Målet är avvisat och skickat tillbaka");
    setMode(null); setMotivering("");
    onDone();
  };

  const komplettera = async () => {
    if (!motivering.trim()) return toast.error("Beskriv vad som behöver kompletteras");
    setBusy(true);
    const { error } = await supabase
      .from("verksamhetsmal")
      .update({
        status: "inskickad",
        avvisad_kommentar: motivering.trim(),
        granskad_av: currentUserId,
        granskad_at: new Date().toISOString(),
      })
      .eq("id", malId);
    if (!error && currentUserId) {
      await supabase.from("mal_kommentar").insert({
        mal_id: malId, forfattare_id: currentUserId, typ: "kommentar",
        meddelande: "Begäran om komplettering: " + motivering.trim(),
      });
    }
    setBusy(false);
    if (error) return toast.error("Kunde inte skicka tillbaka", { description: error.message });
    toast.success("Målet skickat tillbaka för komplettering");
    setMode(null); setMotivering("");
    onDone();
  };

  const kanBesluta = status === "inskickad" && !isOwner;

  return (
    <Card className="border-brand-red/40 shadow-sm">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <CheckCircle2 className="h-4 w-4 text-brand-red" />
          Beslut
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {kanBesluta && mode === null && (
          <div className="flex flex-col gap-2.5">
            <Button
              onClick={godkann}
              disabled={busy}
              className="h-12 justify-start bg-emerald-600 text-base font-semibold hover:bg-emerald-700"
            >
              <CheckCircle2 className="mr-2 h-5 w-5" /> Godkänn målet
            </Button>
            <Button
              onClick={() => { setMode("komplettera"); setMotivering(""); }}
              disabled={busy}
              className="h-12 justify-start bg-amber-500 text-base font-semibold text-white hover:bg-amber-600"
            >
              <RefreshCw className="mr-2 h-5 w-5" /> Begär komplettering
            </Button>
            <Button
              onClick={() => { setMode("avvisa"); setMotivering(""); }}
              disabled={busy}
              variant="outline"
              className="h-12 justify-start border-brand-red/50 text-base font-semibold text-brand-red hover:bg-brand-red/5"
            >
              <XCircle className="mr-2 h-5 w-5" /> Avvisa målet
            </Button>
            <p className="mt-1 text-[11px] italic text-muted-foreground">
              <strong>Godkänn</strong> publicerar målet skarpt. <strong>Komplettering</strong> ger chefen återkoppling; målet ligger kvar i granskningskön. <strong>Avvisa</strong> stänger målet — chefen får skapa ett nytt.
            </p>
          </div>
        )}
        {kanBesluta && mode !== null && (
          <div className="space-y-2 rounded-md border border-dashed border-brand-red/40 p-3">
            <Label className="text-xs">
              {mode === "avvisa" ? "Motivering till avvisning" : "Vad behöver kompletteras?"}
            </Label>
            <RichText
              rows={5}
              value={motivering}
              onChange={(e) => setMotivering(e.target.value)}
              placeholder={
                mode === "avvisa"
                  ? "Beskriv varför målet inte kan godkännas…"
                  : "Beskriv vad som behöver förtydligas, kompletteras eller omformuleras…"
              }
            />
            <div className="flex gap-2">
              <Button
                size="sm"
                onClick={mode === "avvisa" ? avvisa : komplettera}
                disabled={busy || !motivering.trim()}
                className={mode === "avvisa" ? "bg-brand-red hover:bg-brand-red/90" : "bg-amber-500 hover:bg-amber-600"}
              >
                {mode === "avvisa" ? "Avvisa och skicka tillbaka" : "Skicka tillbaka för komplettering"}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => { setMode(null); setMotivering(""); }}>
                Avbryt
              </Button>
            </div>
          </div>
        )}
        {status === "inskickad" && isOwner && (
          <p className="rounded-md bg-muted/40 p-3 text-xs italic text-muted-foreground">
            Du har själv skapat detta mål och kan inte granska det. En annan målgranskare behöver fatta beslut.
          </p>
        )}
        {status === "godkand" && (
          <p className="rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">
            Målet är godkänt. Enheten kan fortsätta ändra målet, nyckeltalen och aktiviteterna under året. Ändringarna visas i historiken.
          </p>
        )}
        {status === "avvisad" && (
          <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-900">
            <div className="text-[11px] font-sans font-semibold uppercase tracking-wide">
              Målet är avvisat
            </div>
            {avvisadKommentar && (
              <p className="mt-1 whitespace-pre-wrap font-serif">{avvisadKommentar}</p>
            )}
          </div>
        )}
        {status === "utkast" && (
          <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
            <div className="text-[11px] font-sans font-semibold uppercase tracking-wide">
              Målet är ett utkast
            </div>
            <p className="mt-1 font-serif">
              Målet har inte skickats in för granskning ännu{avvisadKommentar ? " — eller har skickats tillbaka för komplettering:" : "."}
            </p>
            {avvisadKommentar && (
              <p className="mt-1 whitespace-pre-wrap font-serif italic">{avvisadKommentar}</p>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

